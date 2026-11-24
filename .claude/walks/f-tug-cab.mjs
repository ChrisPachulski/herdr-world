import { fps, board, until } from './common.mjs';
export default async ({ page, wait, shot, point }) => {
  await board(page, wait, 'tug');
  await page.evaluate(() => window.herdrWorld.voyage.drop('tug', 'cab'));
  await until(page, (r) => r.where === 'room', 60000);
  await wait(1500);
  const at = async (feet, to, name) => {
    await page.evaluate(([f, t]) => { const { voyage } = window.herdrWorld; voyage.goTo(f, Math.atan2(-(t[0] - f[0]), -(t[2] - f[2]))); const d = voyage.drive().feet; d.pitch = Math.atan2(t[1] - (d.y + 1.7), Math.hypot(t[0] - d.x, t[2] - d.z)); }, [feet, to]);
    await wait(900);
    return shot(name);
  };
  await at([-2.7, 5.4, 7.85], [-5, 6.5, 8.4], 'a-walkin');
  await at([-3.5, 5.4, 8.0], [-3.5, 6.2, 11], 'b-behind-seat');
  await at([-3.1, 5.4, 8.6], [-4.4, 6.0, 9.5], 'c-telegraph');
  await at([-3.9, 5.4, 8.6], [-3.5, 6.0, 9.9], 'd-seat-from-side');
  console.log('POINT seat', JSON.stringify(await point('tug-seat')));
  await at([-3.0, 5.4, 8.7], [-3.5, 6.1, 10.2], 'e-point');
  console.log('POINT seat2', JSON.stringify(await point('tug-seat')));
  await page.evaluate(() => window.herdrWorld.voyage.press('tug-helm'));
  await wait(2500);
  await shot('f-seated');
  await fps(page, 'seated');
};
