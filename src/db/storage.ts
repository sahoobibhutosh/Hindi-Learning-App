import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { create } from 'zustand';
import { allExercises, type Exercise } from '../grammar/exercises';
import { nouns, units, type Gender, type Script } from '../grammar/content';
import { freshSchedule, localDay, reward, schedule, type Grade, type Schedule } from './progress';

export type Settings = {
  onboarded: boolean; level: number; genderHelp: boolean; script: Script; goal: number; selfGender: Gender;
  theme: 'system' | 'light' | 'dark'; audioRate: number; voice: string; autoAudio: boolean; haptics: boolean;
  sounds: boolean; reducedMotion: boolean; fontScale: number; masculine: string; feminine: string; reminders: boolean; difficulty: string;
};
export const defaults: Settings = {
  onboarded: false, level: 1, genderHelp: true, script: 'both', goal: 5, selfGender: 'm',
  theme: 'system', audioRate: 1, voice: '', autoAudio: false, haptics: true, sounds: true, reducedMotion: false,
  fontScale: 1, masculine: '#315CBE', feminine: '#A82F68', reminders: false, difficulty: 'All',
};
export type Attempt = { id: string; exerciseId: string; nounId: string | null; topic: string; given: string; answer: string; context: string; correct: number; time: number };
export type ReviewCard = Schedule & { exerciseId: string; topic: string; exerciseJson?: string };
export type Activity = { day: string; seconds: number; answers: number };
export type Completion = { id: string; unit: number; stage: number; stars: number; score: number };
export type Session = {
  id: string; title: string; questions: Exercise[]; index: number; score: number; combo: number; started: number;
  given?: string; credited?: boolean; unit?: number; stage?: number; mode?: string;
};

type Progress = {
  ready: boolean; failure: string; settings: Settings; attempts: Attempt[]; reviews: ReviewCard[];
  bookmarks: string[]; completions: Completion[]; xp: number; activity: Activity[]; session: Session | null;
};
export const useProgress = create<Progress>(() => ({
  ready: false, failure: '', settings: defaults, attempts: [], reviews: [], bookmarks: [], completions: [], xp: 0, activity: [], session: null,
}));

let connection: Promise<SQLiteDatabase> | undefined;
const database = () => connection ??= openDatabaseAsync('hindiflow.db');
const version = 2;
const curriculumVersion = '1';

const schema = `
CREATE TABLE IF NOT EXISTS curriculum_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS nouns (id TEXT PRIMARY KEY, hi TEXT NOT NULL, ro TEXT NOT NULL, english TEXT NOT NULL, gender TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS exercises (id TEXT PRIMARY KEY, topic TEXT NOT NULL, nounId TEXT REFERENCES nouns(id));
CREATE INDEX IF NOT EXISTS exercises_topic ON exercises(topic);
CREATE TABLE IF NOT EXISTS units (id INTEGER PRIMARY KEY, title TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS lessons (id TEXT PRIMARY KEY, unit INTEGER NOT NULL REFERENCES units(id), stage INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS preferences (id INTEGER PRIMARY KEY CHECK(id=1), json TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS user_progress (id TEXT PRIMARY KEY, unit INTEGER NOT NULL, stage INTEGER NOT NULL, stars INTEGER NOT NULL, score INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS exercise_attempts (id TEXT PRIMARY KEY, exerciseId TEXT NOT NULL, nounId TEXT, topic TEXT NOT NULL, given TEXT NOT NULL, answer TEXT NOT NULL, context TEXT NOT NULL, correct INTEGER NOT NULL, time INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS attempts_topic ON exercise_attempts(topic, time);
CREATE INDEX IF NOT EXISTS attempts_noun ON exercise_attempts(nounId, time);
CREATE TABLE IF NOT EXISTS review_cards (exerciseId TEXT PRIMARY KEY, topic TEXT NOT NULL, repetitions INTEGER NOT NULL, ease REAL NOT NULL, interval INTEGER NOT NULL, due INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS reviews_due ON review_cards(due);
CREATE TABLE IF NOT EXISTS bookmarks (id TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS reward_transactions (id TEXT PRIMARY KEY, xp INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS daily_activity (day TEXT PRIMARY KEY, seconds INTEGER NOT NULL, answers INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS active_session (id INTEGER PRIMARY KEY CHECK(id=1), json TEXT NOT NULL);
`;

async function refresh() {
  const db = await database();
  const [prefs, attempts, reviews, bookmarks, completions, xp, activity, session] = await Promise.all([
    db.getFirstAsync<{ json: string }>('SELECT json FROM preferences WHERE id=1'),
    db.getAllAsync<Attempt>('SELECT * FROM exercise_attempts ORDER BY time DESC'),
    db.getAllAsync<ReviewCard>('SELECT * FROM review_cards ORDER BY due'),
    db.getAllAsync<{ id: string }>('SELECT id FROM bookmarks ORDER BY id'),
    db.getAllAsync<Completion>('SELECT * FROM user_progress ORDER BY unit, stage'),
    db.getFirstAsync<{ total: number }>('SELECT COALESCE(SUM(xp), 0) AS total FROM reward_transactions'),
    db.getAllAsync<Activity>('SELECT * FROM daily_activity ORDER BY day DESC'),
    db.getFirstAsync<{ json: string }>('SELECT json FROM active_session WHERE id=1'),
  ]);
  useProgress.setState({ ready: true, failure: '', settings: { ...defaults, ...JSON.parse(prefs?.json ?? '{}') },
    attempts, reviews, bookmarks: bookmarks.map(b => b.id), completions, xp: xp?.total ?? 0, activity,
    session: session ? JSON.parse(session.json) as Session : null });
}

async function seedRows(db: SQLiteDatabase, table: 'nouns' | 'units' | 'lessons' | 'exercises', rows: (string | number | null)[][]) {
  const batchSize = 100;
  for (let start = 0; start < rows.length; start += batchSize) {
    const batch = rows.slice(start, start + batchSize);
    const placeholders = batch.map(row => `(${row.map(() => '?').join(',')})`).join(',');
    await db.runAsync(`INSERT OR REPLACE INTO ${table} VALUES ${placeholders}`, batch.flat());
  }
}

export async function initialize() {
  try {
    const db = await database();
    await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    const meta = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    if ((meta?.user_version ?? 0) > version) throw new Error('This database was created by a newer version of HindiFlow.');
    await db.withExclusiveTransactionAsync(async tx => {
      await tx.execAsync(schema);
      if ((meta?.user_version ?? 0) < 2) {
        await tx.execAsync("ALTER TABLE review_cards ADD COLUMN exerciseJson TEXT NOT NULL DEFAULT ''");
      }
      const curriculum = await tx.getFirstAsync<{ value: string }>("SELECT value FROM curriculum_meta WHERE key='version'");
      if (curriculum?.value !== curriculumVersion) {
        await seedRows(tx, 'nouns', nouns.map(n => [n.id, n.hi, n.ro, n.en, n.gender]));
        await seedRows(tx, 'units', units.map(u => [u.id, u.title]));
        await seedRows(tx, 'lessons', units.flatMap(u => Array.from({ length: 5 }, (_, stage) => [`${u.id}:${stage}`, u.id, stage])));
        await seedRows(tx, 'exercises', allExercises.map(q => [q.id, q.topic, q.nounId ?? null]));
        await tx.runAsync("INSERT OR REPLACE INTO curriculum_meta VALUES ('version', ?)", curriculumVersion);
      }
      await tx.execAsync(`PRAGMA user_version = ${version}`);
    });
    await refresh();
  } catch (error) {
    useProgress.setState({ failure: error instanceof Error ? error.message : 'Could not open local storage.' });
  }
}

let lastWrite = Promise.resolve();
function write(operation: (db: SQLiteDatabase) => Promise<void>) {
  const result = lastWrite.then(async () => { await operation(await database()); await refresh(); });
  lastWrite = result.catch(() => undefined);
  return result;
}

export function updateSettings(changes: Partial<Settings>) {
  return write(async db => {
    const settings = { ...useProgress.getState().settings, ...changes };
    await db.runAsync('INSERT OR REPLACE INTO preferences VALUES (1, ?)', JSON.stringify(settings));
  });
}

export function setBookmark(id: string) {
  return write(async db => {
    if (useProgress.getState().bookmarks.includes(id)) await db.runAsync('DELETE FROM bookmarks WHERE id = ?', id);
    else await db.runAsync('INSERT OR IGNORE INTO bookmarks VALUES (?)', id);
  });
}

async function storeSession(db: SQLiteDatabase, session: Session | null) {
  if (session) await db.runAsync('INSERT OR REPLACE INTO active_session VALUES (1, ?)', JSON.stringify(session));
  else await db.runAsync('DELETE FROM active_session');
}
export const saveSession = (session: Session | null) => write(db => storeSession(db, session));

export function recordAnswer(session: Session, exercise: Exercise, given: string, correct: boolean, grade?: Grade, credit = true) {
  return write(async db => {
    await db.withExclusiveTransactionAsync(async tx => {
      const id = `${session.id}:${session.index}`;
      const now = Date.now();
      const attempt = credit ? await tx.runAsync(
        'INSERT OR IGNORE INTO exercise_attempts VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        id, exercise.id, exercise.nounId ?? null, exercise.topic, given, exercise.answer.hi, exercise.text?.hi ?? exercise.prompt, Number(correct), now,
      ) : undefined;
      if (attempt?.changes) {
        const previous = await tx.getFirstAsync<ReviewCard>('SELECT * FROM review_cards WHERE exerciseId = ?', exercise.id);
        const next = schedule(previous ?? freshSchedule, grade ?? (correct ? 'Good' : 'Again'), now);
        await tx.runAsync('INSERT OR REPLACE INTO review_cards VALUES (?, ?, ?, ?, ?, ?, ?)',
          exercise.id, exercise.topic, next.repetitions, next.ease, next.interval, next.due, JSON.stringify(exercise));
        await tx.runAsync('INSERT OR IGNORE INTO reward_transactions VALUES (?, ?)', id, reward(correct, session.combo));
        await tx.runAsync(`INSERT INTO daily_activity VALUES (?, 0, 1)
          ON CONFLICT(day) DO UPDATE SET answers = answers + 1`, localDay(now));
      }
      await storeSession(tx, { ...session, given, credited: credit });
    });
  });
}

export function finishSession(session: Session) {
  return write(async db => {
    await db.withExclusiveTransactionAsync(async tx => {
      const total = session.questions.length;
      const perfect = session.score === total;
      const passed = session.score / total >= 0.6;
      const stars = perfect ? 3 : session.score / total >= 0.8 ? 2 : 1;
      if (session.unit !== undefined && session.stage !== undefined && passed) {
        const lessonId = `${session.unit}:${session.stage}`;
        await tx.runAsync(`INSERT INTO user_progress VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET stars = MAX(stars, excluded.stars), score = MAX(score, excluded.score)`,
          lessonId, session.unit, session.stage, stars, session.score);
        await tx.runAsync('INSERT OR IGNORE INTO reward_transactions VALUES (?, ?)', `lesson:${lessonId}`, 25);
        if (perfect) await tx.runAsync('INSERT OR IGNORE INTO reward_transactions VALUES (?, 20)', `perfect:${lessonId}`);
        const complete = await tx.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM user_progress WHERE unit = ?', session.unit);
        if (complete?.count === 5) await tx.runAsync('INSERT OR IGNORE INTO reward_transactions VALUES (?, 100)', `unit:${session.unit}`);
      }
      const timing = await tx.runAsync('INSERT OR IGNORE INTO reward_transactions VALUES (?, 0)', `finished:${session.id}`);
      if (timing.changes) {
        const now = Date.now();
        const seconds = Math.max(0, Math.min(60 * 15, Math.round((now - session.started) / 1000)));
        await tx.runAsync(`INSERT INTO daily_activity VALUES (?, ?, 0)
          ON CONFLICT(day) DO UPDATE SET seconds = seconds + excluded.seconds`, localDay(now), seconds);
        if (passed && (session.mode === 'daily' || session.mode === 'boss')) {
          await tx.runAsync('INSERT OR IGNORE INTO reward_transactions VALUES (?, ?)', `${session.mode}:${localDay(now)}`, session.mode === 'daily' ? 50 : 150);
        }
      }
      await storeSession(tx, null);
    });
  });
}

const backupTables = {
  preferences: ['id', 'json'],
  user_progress: ['id', 'unit', 'stage', 'stars', 'score'],
  exercise_attempts: ['id', 'exerciseId', 'nounId', 'topic', 'given', 'answer', 'context', 'correct', 'time'],
  review_cards: ['exerciseId', 'topic', 'repetitions', 'ease', 'interval', 'due', 'exerciseJson'],
  bookmarks: ['id'],
  reward_transactions: ['id', 'xp'],
  daily_activity: ['day', 'seconds', 'answers'],
  active_session: ['id', 'json'],
} as const;
type Table = keyof typeof backupTables;
const tables = Object.keys(backupTables) as Table[];
type Scalar = string | number | null;
type ExportData = Record<Table, Record<string, Scalar>[]>;

export async function exportBackup() {
  const snapshot = await lastWrite.then(async () => {
    const db = await database();
    const rows = {} as ExportData;
    await db.withExclusiveTransactionAsync(async tx => {
      for (const table of tables) rows[table] = await tx.getAllAsync(`SELECT * FROM ${table}`);
    });
    return rows;
  });
  return JSON.stringify({ format: 'HindiFlow', version, data: snapshot });
}

export function parseBackup(raw: string): ExportData {
  const backup = JSON.parse(raw);
  if (backup?.format !== 'HindiFlow' || ![1, version].includes(backup?.version) || !backup.data) throw new Error('Choose a compatible HindiFlow backup.');
  const numberColumns = ['unit', 'stage', 'stars', 'score', 'correct', 'time', 'repetitions', 'ease', 'interval', 'due', 'xp', 'seconds', 'answers'];
  const data = backup.data as ExportData;
  if (backup.version === 1 && Array.isArray(data.review_cards)) data.review_cards = data.review_cards.map(row => ({ ...row, exerciseJson: '' }));
  for (const table of tables) {
    if (!Array.isArray(data[table]) || data[table].length > 100_000) throw new Error('This backup has an invalid table.');
    for (const row of data[table]) {
      if (!row || typeof row !== 'object') throw new Error('This backup contains an invalid record.');
      for (const col of backupTables[table]) {
        const value = row[col];
        const numericId = col === 'id' && (table === 'preferences' || table === 'active_session');
        if (numericId ? value !== 1 : numberColumns.includes(col) ? typeof value !== 'number' || !Number.isFinite(value) || value < 0 : typeof value !== 'string' && !(col === 'nounId' && value === null)) {
          throw new Error('This backup contains an invalid field.');
        }
      }
      if (table === 'preferences') {
        const settings = JSON.parse(String(row.json));
        if (!settings || !['both', 'hi', 'ro'].includes(settings.script) || !['light', 'dark', 'system'].includes(settings.theme) || typeof settings.goal !== 'number' || settings.goal < 1 || settings.goal > 180) throw new Error('This backup has invalid settings.');
      }
      if (table === 'review_cards' && row.exerciseJson) {
        const exercise = JSON.parse(String(row.exerciseJson));
        if (!exercise || typeof exercise.prompt !== 'string' || exercise.id !== row.exerciseId || !exercise.answer || !Array.isArray(exercise.options)) throw new Error('This backup has an invalid review exercise.');
      }
      if (table === 'active_session') {
        const active = JSON.parse(String(row.json)) as Session;
        if (!active || !Array.isArray(active.questions) || !active.questions.length || !Number.isInteger(active.index) || active.index < 0 || active.index >= active.questions.length || !active.questions.every(q => q.answer && q.options && q.prompt)) throw new Error('This backup has an invalid session.');
      }
    }
  }
  return data;
}
export function restoreBackup(data: ExportData) {
  return write(async db => {
    await db.withExclusiveTransactionAsync(async tx => {
      for (const table of tables) {
        await tx.runAsync(`DELETE FROM ${table}`);
        const columns = backupTables[table];
        for (const row of data[table]) await tx.runAsync(
          `INSERT INTO ${table} (${columns.join(',')}) VALUES (${columns.map(() => '?').join(',')})`, columns.map(col => row[col]),
        );
      }
    });
  });
}
export const resetProgress = () => restoreBackup(Object.fromEntries(tables.map(table => [table, []])) as unknown as ExportData);
