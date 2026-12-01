export const meta = {
  name: 'fleet-blender',
  description: 'Every ship\'s hull remodelled in Blender: one ship-blender subtree per ship, a pool of ships at a time',
  phases: [{ title: 'Fleet', detail: 'a ship-blender workflow per ship, a pool of ships at once' }],
}
phase('Fleet')
const queue = args.ships.slice()
const pool = args.pool || 4
const done = []
const worker = async () => {
  while (queue.length) {
    const ship = queue.shift()
    log('start ' + ship.id + ' (' + queue.length + ' waiting)')
    let result
    try {
      result = await workflow({ scriptPath: args.child }, ship)
    } catch (error) {
      result = { id: ship.id, ok: false, stage: 'workflow', summary: String(error && error.message || error) }
    }
    done.push(result)
    log('end ' + ship.id + ': ' + (result && result.ok ? 'committed, check PASS' : 'NOT finished') + (result && result.judge ? ', judge ' + result.judge.before + ' -> ' + result.judge.after : ''))
  }
}
await parallel(Array.from({ length: pool }, () => worker))
return done
