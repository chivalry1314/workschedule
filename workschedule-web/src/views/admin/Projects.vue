<template>
  <div class="admin-projects">
    <div class="toolbar">
      <van-button type="primary" icon="plus" size="small" @click="create">新建项目</van-button>
    </div>

    <van-list>
      <van-cell-group inset>
        <van-cell
          v-for="project in list"
          :key="project.id"
          :title="project.name"
          :label="project.code || project.remark || ''"
          :value="project.status === 1 ? '有效' : '停用'"
          @click="edit(project)"
        />
      </van-cell-group>
    </van-list>

    <van-popup v-model:show="showForm" position="bottom" round :style="{ height: '60%' }">
      <div class="form-wrap">
        <h3>{{ editing ? '编辑项目' : '新建项目' }}</h3>
        <van-field v-model="form.name" label="项目名称" placeholder="请输入项目名称" />
        <van-field v-model="form.code" label="项目编码" placeholder="可选" :disabled="editing" />
        <van-field v-model="form.remark" label="备注" placeholder="可选" />
        <van-field v-if="editing" name="status" label="状态">
          <template #input>
            <van-switch v-model="form.status" :active-value="1" :inactive-value="0" />
          </template>
        </van-field>
        <div class="form-actions">
          <van-button round block type="primary" @click="onSubmit">保存</van-button>
          <van-button round block @click="showForm = false">取消</van-button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { showToast } from 'vant'
import { getProjects, createProject, updateProject } from '@/api/project'
import { withLoading } from '@/utils/loading'

const list = ref<any[]>([])
const showForm = ref(false)
const editing = ref(false)

const form = reactive({
  id: 0,
  name: '',
  code: '',
  remark: '',
  status: 1,
})

const loadProjects = async () => {
  list.value = await getProjects()
}

const resetForm = () => {
  form.id = 0
  form.name = ''
  form.code = ''
  form.remark = ''
  form.status = 1
}

const create = () => {
  editing.value = false
  resetForm()
  showForm.value = true
}

const edit = (project: any) => {
  editing.value = true
  form.id = Number(project.id)
  form.name = project.name
  form.code = project.code || ''
  form.remark = project.remark || ''
  form.status = project.status ?? 1
  showForm.value = true
}

const onSubmit = async () => {
  const payload: any = {
    name: form.name,
    remark: form.remark || undefined,
  }
  if (editing.value) {
    payload.status = form.status
    await withLoading(() => updateProject(form.id, payload))
  } else {
    payload.code = form.code || undefined
    await withLoading(() => createProject(payload))
  }
  showToast('保存成功')
  showForm.value = false
  loadProjects()
}

onMounted(() => {
  loadProjects()
})
</script>

<style scoped>
.admin-projects {
  padding: 12px;
}

.toolbar {
  margin-bottom: 12px;
}

.form-wrap {
  padding: 16px;
}

.form-wrap h3 {
  text-align: center;
  margin-bottom: 16px;
}

.form-actions {
  margin-top: 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
</style>
