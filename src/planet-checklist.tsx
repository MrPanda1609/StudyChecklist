import { ChevronDown } from 'lucide-react'
import { useMinute } from './live'
import { Progress } from './ui'
import { isPlanetServer, planetDone, planetOutings, planetResetLabel, planetRoutine, planetServers, type PlanetDaily, type PlanetServer, type PlanetTask, type PlanetTaskId } from './petit-planet'

type Props = {
  state: PlanetDaily; onServer: (server: PlanetServer) => void; onCheck: (task: PlanetTaskId, checked: boolean) => void
}

export function PlanetChecklist({ state, onServer, onCheck }: Props) {
  const now = useMinute()
  const checked = new Set(planetDone(state, now))
  const count = planetRoutine.filter(task => checked.has(task.id)).length
  const total = planetRoutine.length

  function option(task: PlanetTask) {
    return <label key={task.id} className="planet-task">
      <input type="checkbox" checked={checked.has(task.id)} aria-label={task.label} aria-describedby={`planet-hint-${task.id}`} onChange={event => onCheck(task.id, event.target.checked)} />
      <span><strong>{task.label}</strong><small id={`planet-hint-${task.id}`}>{task.hint}</small></span>
    </label>
  }

  return <details className="planet-daily">
    <summary className="planet-summary">
      <img src="/planet-garden.png" width="64" height="64" alt="" />
      <span className="planet-title"><strong>Petit Planet</strong><span>Checklist hằng ngày</span></span>
      <span className="planet-summary-end"><span className="numeric" title="Việc thường ngày đã làm">{count}/{total}</span><ChevronDown size={16} aria-hidden="true" /></span>
    </summary>
    <div className="planet-content">
      <div className="planet-day">
        <label>Máy chủ <span className="select-field"><select value={state.server} onChange={event => {
          const server = event.target.value
          if (isPlanetServer(server)) onServer(server)
        }}>{Object.entries(planetServers).map(([key, option]) => <option key={key} value={key}>{option.label}</option>)}</select><ChevronDown size={14} aria-hidden="true" /></span></label>
        <p>Làm mới lúc <strong className="numeric">{planetResetLabel(state.server, now)}</strong> giờ Việt Nam</p>
      </div>
      <fieldset className="planet-tasks">
        <legend>Việc thường ngày</legend>
        <Progress percent={count / total * 100} label="Tiến độ Petit Planet" />
        {planetRoutine.map(option)}
      </fieldset>
      <fieldset className="planet-tasks planet-outings">
        <legend>Nếu đã mở hoặc có thời gian</legend>
        {planetOutings.map(option)}
      </fieldset>
      <div className="planet-sources"><a href="https://gameta.gg/petit-planet/vi/guides/daily-footprints/" target="_blank" rel="noreferrer">Hướng dẫn Dấu Chân</a><a href="https://gameta.gg/petit-planet/vi/guides/daily-reset-time/" target="_blank" rel="noreferrer">Giờ làm mới</a></div>
    </div>
  </details>
}
