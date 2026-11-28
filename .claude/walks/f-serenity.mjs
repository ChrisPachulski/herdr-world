// Draw and time full frames at the rig's current viewport. Omitting a pass is a page-local
// measurement so the room can be timed independently of the hangar and the aft monitor.
export function profileFrame(page, name, isolated = false) {
  return page.evaluate(async ({ name, isolated }) => {
    const { renderer, voyage, scene: hangar, camera } = window.herdrWorld;
    const original = renderer.render;
    const fixed = window.herdrWorld.pinned;
    const forward = camera.getWorldDirection(camera.position.clone());
    const baseline = fixed ?? {
      eye: camera.position.toArray(),
      look: camera.position.clone().addScaledVector(forward, 8).toArray(),
      fov: camera.fov,
    };
    const right = forward.clone().cross(camera.up).normalize().toArray();
    const { width, height } = renderer.domElement;
    const results = [];
    const modes = isolated ? ['full', 'moving', 'without-monitor', 'without-windows', 'room'] : ['full', 'moving'];
    try {
      for (const mode of modes) {
        const count = {};
        let frames = 0;
        let worst = 0;
        const start = performance.now();
        let last = start;
        renderer.render = function (scene, lens) {
          const target = renderer.getRenderTarget();
          const pass = scene === hangar && target
            ? ({ 'outside-window': 'windows', 'outside-portal': 'portal' }[target.texture.name] ?? 'monitor')
            : scene === voyage.scene() && lens === camera ? 'room' : 'other';
          const skip = (mode === 'room' && scene === hangar && target)
            || (mode === 'without-monitor' && pass === 'monitor')
            || (mode === 'without-windows' && ['windows', 'portal'].includes(pass));
          if (skip) return;
          const before = { ...renderer.info.render };
          const began = performance.now();
          const value = original.call(this, scene, lens);
          const totals = count[pass] ??= { calls: 0, triangles: 0, ms: 0, renders: 0 };
          totals.renders += 1;
          totals.calls += renderer.info.render.calls - before.calls;
          totals.triangles += renderer.info.render.triangles - before.triangles;
          totals.ms += performance.now() - began;
          return value;
        };
        const elapsed = await new Promise((done) => {
          const tick = (now) => {
            frames += 1;
            worst = Math.max(worst, now - last);
            last = now;
            if (now - start >= 2000) {
              done(now - start);
              return;
            }
            if (mode === 'moving') {
              const shift = Math.sin((now - start) * Math.PI / 1000);
              window.herdrWorld.pinned = {
                ...baseline,
                eye: baseline.eye.map((value, axis) => value + right[axis] * shift * 0.19),
                look: baseline.look.map((value, axis) => value + right[axis] * shift * 0.57),
              };
            }
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        });
        results.push({ mode, fps: frames * 1000 / elapsed, worst, passes: Object.fromEntries(
          Object.entries(count).map(([pass, totals]) => [pass, Object.fromEntries(
            Object.entries(totals).map(([key, total]) => [key, +(total / frames).toFixed(2)]),
          )]),
        ) });
        window.herdrWorld.pinned = fixed;
      }
    } finally {
      renderer.render = original;
      window.herdrWorld.pinned = fixed;
    }
    return { name, viewport: [width, height], pixelRatio: renderer.getPixelRatio(), results };
  }, { name, isolated });
}
