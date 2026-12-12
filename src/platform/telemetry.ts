export function createTelemetry(send: (name: string, data: Record<string, unknown>) => void) {
  let previous: number | null = null, started: number | null = null, activeMs = 0;
  let frames: number[] = [];
  return {
    progress(name: 'progression_started' | 'progression_completed' | 'progression_failed', levelId: string, reason?: string) {
      send(name, { level_id: levelId, ...(reason ? { reason } : {}), game_version: '0.2.0' });
    },
    frame(now: number, active: boolean) {
      if (!active) { previous = null; return; }
      if (started === null) started = now;
      if (previous !== null) { const elapsed = now - previous; if (elapsed > 0) { frames.push(elapsed); activeMs += elapsed; } }
      previous = now;
      if (activeMs < 30_000 || frames.length === 0) return;
      const sorted = [...frames].sort((a, b) => a - b);
      const percentile = (fraction: number) => sorted[Math.min(sorted.length - 1, Math.floor(fraction * (sorted.length - 1)))];
      send('performance_sample', {
        target_fps: 60, window_ms: now - started, active_ms: activeMs, frame_count: frames.length,
        fps_avg: 1000 * frames.length / activeMs, fps_p10: 1000 / percentile(0.9),
        frame_time_p50_ms: percentile(0.5), frame_time_p95_ms: percentile(0.95), frame_time_p99_ms: percentile(0.99),
        frame_time_max_ms: sorted[sorted.length - 1],
        ...Object.fromEntries([50, 100, 250, 500, 1000].map(limit => [`frames_over_${limit}ms`, frames.filter(time => time > limit).length])),
        game_version: '0.2.0',
      });
      frames = []; activeMs = 0; started = now;
    },
  };
}
