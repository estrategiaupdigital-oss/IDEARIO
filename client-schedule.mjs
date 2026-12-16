// Lista explícita de datos visibles para los dos accesos de clientes.
const labels = {
  rowNumber:'N.º',title:'Nombre de la tarea',status:'Estado',people:'Responsables',project:'Proyecto',
  due:'Fecha de entrega',publishOn:'Fecha de publicación',priority:'Prioridad',format:'Formato',
  postType:'Caption',copy:'Texto o copy',notes:'Observaciones de la pieza',references:'Recursos referentes',
  editLink:'Link de edición',resourceLink:'Link de recursos'
}
const baseStages = { todo:'Por hacer',doing:'En progreso',review:'En revisión',done:'Completadas' }
export const activeTask = task => task && !task.deleted && !task.deletedAt
export function monthOf(task) {
  const month = task.planningMonth || (task.publishOn || task.due || '').slice(0,7)
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : ''
}
export function clientSchedule(state,tasks) {
  const labelColor = key => {
    const color = state.taskLabelColors?.[key]
    return typeof color === 'string' && /^#[\da-f]{6}$/i.test(color) ? color : undefined
  }
  const people = new Map((state.people || []).map(person => [person.id,person.name]))
  const projects = new Map(state.projects.map(project => [project.id,project.name]))
  const fields = Object.fromEntries(Object.entries(labels).map(([key,label]) => [key,state.taskFieldLabels?.[key] || label]))
  const stages = Object.fromEntries(Object.entries(baseStages).map(([key,label]) => [key,state.taskStatusNames?.[key] || label]))
  return { fields,stages,tasks:tasks.map(task => {
    const ids = task.people ?? (task.person ? [task.person] : [])
    const stage = Object.hasOwn(stages,task.status) ? task.status : 'todo'
    return {
      id:task.id,title:task.title || '',stage,month:monthOf(task),
      status:state.taskStatuses?.find(option => option.id === task.statusOption)?.name || stages[stage],
      statusColor:labelColor('status:' + (task.statusOption || stage)),
      formatColor:task.format ? labelColor('format:' + task.format.normalize('NFC').toLocaleLowerCase('es')) : undefined,
      people:ids.map(id => people.get(id)).filter(Boolean),project:projects.get(task.project) || '',
      priority:state.taskPriorityNames?.[task.priority] || task.priority || '',due:task.due || '',publishOn:task.publishOn || '',format:task.format || '',
      postType:task.postType || '',copy:task.copy || '',notes:task.notes || '',references:task.references || '',
      editLink:task.editLink || '',resourceLink:task.resourceLink || ''
    }
  }).sort((a,b) => (a.publishOn || a.due || '9999').localeCompare(b.publishOn || b.due || '9999')) }
}
