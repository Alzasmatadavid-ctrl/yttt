/**
 * Parar el servidor (despliegue, reinicio): no se empieza ningún trabajo más, se espera a que termine la vuelta de la
 * cola que esté en marcha antes de cerrar la base de datos, y los trabajos reclamados que no se llegaron a empezar
 * vuelven a la cola sin gastar un intento. Archivo aparte: stopWorker deja el módulo «parando» para el resto del proceso.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { getDb } from '../../src/database/client.js';
import { scheduledJobs } from '../../src/database/schema.js';
import { claimDueJobs, releaseClaimedJob, scheduleJob } from '../../src/automation/jobs.js';
import { runDueJobs, stopWorker } from '../../src/automation/worker.js';
import { registerTrainer, setupTestApp, teardownTestApp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await setupTestApp();
});
afterAll(async () => {
  await teardownTestApp(app);
});

describe('Parada del servidor', () => {
  it('un trabajo reclamado que no se llegó a empezar vuelve a la cola tal como estaba, sin gastar un intento', async () => {
    const T = await registerTrainer(app);
    const job = await scheduleJob({ businessId: T.businessId, type: 'followup', runAt: new Date(Date.now() - 1000), payload: { followUpId: 'no-existe' }, dedupeKey: `p8-parada:${T.businessId}` });
    const claimed = (await claimDueJobs(50)).find((j) => j.id === job.id);
    expect(claimed?.attempts).toBe(job.attempts + 1);

    await releaseClaimedJob(claimed!);

    const [after] = await getDb().select().from(scheduledJobs).where(eq(scheduledJobs.id, job.id));
    expect(after.status).toBe('pending');
    expect(after.attempts).toBe(job.attempts);
    expect(after.lockedAt).toBeNull();
  });

  it('espera a que termine la vuelta en marcha y, después, no empieza ninguna más', async () => {
    let finished = false;
    const running = runDueJobs(0, { forceHousekeeping: true }).then((n) => {
      finished = true;
      return n;
    });

    expect(await stopWorker(10_000)).toBe(true);
    expect(finished).toBe(true);
    await running;

    const T = await registerTrainer(app);
    const job = await scheduleJob({ businessId: T.businessId, type: 'followup', runAt: new Date(Date.now() - 1000), payload: { followUpId: 'no-existe' }, dedupeKey: `p8-parada-2:${T.businessId}` });
    expect(await runDueJobs(10)).toBe(0);
    const [after] = await getDb().select().from(scheduledJobs).where(eq(scheduledJobs.id, job.id));
    expect(after.status).toBe('pending');
  });
});
