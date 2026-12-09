/** @jest-environment node */

import { bank } from '../src/grammar/exercises';
import { initialize, useProgress, finishSession, recordAnswer, parseBackup, exportBackup, restoreBackup, saveSession, defaults, updateSettings, type Session } from '../src/db/storage';
import { buildSession } from '../src/grammar/sessions';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => {
    const { DatabaseSync } = jest.requireActual<typeof import('node:sqlite')>('node:sqlite');
    const sqlite = new DatabaseSync(':memory:');
    const adapter = {
      execAsync: async (sql: string) => sqlite.exec(sql),
      runAsync: async (sql: string, ...params: (string | number | null | (string | number | null)[])[]) => sqlite.prepare(sql).run(...params.flat()),
      getFirstAsync: async (sql: string, ...params: (string | number | null)[]) => sqlite.prepare(sql).get(...params) ?? null,
      getAllAsync: async (sql: string, ...params: (string | number | null)[]) => sqlite.prepare(sql).all(...params),
      withExclusiveTransactionAsync: async (operation: (tx: unknown) => Promise<void>) => {
        sqlite.exec('BEGIN IMMEDIATE');
        try { await operation(adapter); sqlite.exec('COMMIT'); }
        catch (error) { sqlite.exec('ROLLBACK'); throw error; }
      },
    };
    return adapter;
  },
}));

beforeAll(async () => {
  await initialize();
  expect(useProgress.getState().failure).toBe('');
  expect(useProgress.getState().ready).toBe(true);
});

test('SQLite saves an interrupted session and preserves it on initialization', async () => {
  const quiz: Session = { id: 'persist', index: 0, score: 0, combo: 0, title: 'Persistence', started: Date.now(), questions: [bank.possessive[0]] };
  await saveSession(quiz);
  await updateSettings({ script: 'ro' });
  await initialize();
  expect(useProgress.getState().session?.id).toBe(quiz.id);
  expect(useProgress.getState().settings.script).toBe('ro');
});

test('repeated answer and completion writes are idempotent', async () => {
  const question = bank.possessive[1];
  const session: Session = { id: 'idempotent', index: 0, score: 1, combo: 1, title: 'My phone', started: Date.now() - 2000, questions: [question], unit: 6, stage: 0 };
  await Promise.all([recordAnswer(session, question, question.answer.hi, true), recordAnswer(session, question, question.answer.hi, true)]);
  expect(useProgress.getState().attempts.filter(a => a.id.startsWith(session.id))).toHaveLength(1);
  expect(useProgress.getState().reviews.find(card => card.exerciseId === question.id)?.repetitions).toBe(1);
  await Promise.all([finishSession(session), finishSession(session)]);
  expect(useProgress.getState().xp).toBe(55);
  expect(useProgress.getState().completions.filter(c => c.unit === 6)).toHaveLength(1);
  expect(useProgress.getState().session).toBeNull();
});

test('generated audio activity can be scheduled and retrieved offline', async () => {
  const quiz = buildSession({ mode: 'listening', size: 1 }, useProgress.getState(), 1000);
  const q = quiz.questions[0];
  const active: Session = { id: 'listening', index: 0, score: 0, combo: 0, title: 'Listening', started: 1000, questions: [q] };
  await recordAnswer(active, q, q.options.find(option => option.hi !== q.answer.hi)!.hi, false);
  const due = useProgress.getState().reviews.find(card => card.exerciseId === q.id)!;
  expect(buildSession({ mode: 'review', size: 1 }, useProgress.getState(), due.due).questions[0].id).toBe(q.id);
});

test('backup round-trips and rejects invalid metadata', async () => {
  const json = await exportBackup();
  const snapshot = parseBackup(json);
  await updateSettings({ goal: 20 });
  await restoreBackup(snapshot);
  expect(useProgress.getState().settings.goal).toBe(defaults.goal);
  expect(useProgress.getState().settings.script).toBe('ro');
  expect(() => parseBackup(JSON.stringify({ format: 'HindiFlow', version: 999, data: {} }))).toThrow('compatible');
  expect(() => parseBackup(JSON.stringify({ format: 'HindiFlow', version: 2, data: {} }))).toThrow('invalid table');
});

test('text-only fallback does not affect listening accuracy or XP', async () => {
  const state = useProgress.getState();
  const q = bank.conversation[0];
  const session: Session = { id: 'fallback', index: 0, score: 1, combo: 1, title: 'Text fallback', started: Date.now(), questions: [q] };
  await recordAnswer(session, q, q.answer.hi, true, undefined, false);
  expect(useProgress.getState().xp).toBe(state.xp);
  expect(useProgress.getState().attempts).toHaveLength(state.attempts.length);
  expect(useProgress.getState().session?.credited).toBe(false);
});
