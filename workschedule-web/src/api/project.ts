import request from '@/utils/request'

export interface CreateProjectForm {
  name: string
  code?: string
  remark?: string
}

export interface UpdateProjectForm {
  name?: string
  remark?: string
  status?: number
}

export const getProjects = () => request.get('/projects')
export const createProject = (data: CreateProjectForm) => request.post('/projects', data)
export const updateProject = (id: number, data: UpdateProjectForm) =>
  request.put(`/projects/${id}`, data)
