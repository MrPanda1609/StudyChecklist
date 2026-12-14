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

  return <div className="planet-page">
    <header className="planet-header">
      <div>
        <h1>Petit Planet</h1>
        <p>Checklist hằng ngày</p>
        <div className="planet-progress">
          <p><strong className="numeric">{count}/{total}</strong> việc thường ngày đã làm</p>
          <Progress percent={count / total * 100} label="Tiến độ Petit Planet" />
        </div>
      </div>
      <img src="/planet-garden.png" width="204" height="204" alt="" />
    </header>
    <div className="planet-day">
      <label>Máy chủ <span className="select-field"><select value={state.server} onChange={event => {
        const server = event.target.value
        if (isPlanetServer(server)) onServer(server)
      }}>{Object.entries(planetServers).map(([key, option]) => <option key={key} value={key}>{option.label}</option>)}</select><ChevronDown size={14} aria-hidden="true" /></span></label>
      <p>Làm mới lúc <strong className="numeric">{planetResetLabel(state.server, now)}</strong> giờ Việt Nam</p>
    </div>
    <div className="planet-lists">
      <fieldset className="planet-tasks">
        <legend>Việc thường ngày</legend>
        {planetRoutine.map(option)}
      </fieldset>
      <fieldset className="planet-tasks">
        <legend>Nếu đã mở hoặc có thời gian</legend>
        {planetOutings.map(option)}
      </fieldset>
    </div>
    <div className="planet-sources"><a href="https://gameta.gg/petit-planet/vi/guides/daily-footprints/" target="_blank" rel="noreferrer">Hướng dẫn Dấu Chân</a><a href="https://gameta.gg/petit-planet/vi/guides/daily-reset-time/" target="_blank" rel="noreferrer">Giờ làm mới</a></div>
  </div>
}
