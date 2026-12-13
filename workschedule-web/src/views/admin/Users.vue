<template>
  <div class="admin-users">
    <div class="toolbar">
      <van-button type="primary" icon="plus" size="small" @click="create">添加人员</van-button>
    </div>

    <van-list>
      <van-cell-group inset>
        <van-cell
          v-for="user in list"
          :key="user.id"
          :title="user.realName"
          :label="`${user.username}${user.project ? ' · ' + user.project.name : ''}`"
          :value="user.role?.name"
          @click="edit(user)"
        />
      </van-cell-group>
    </van-list>

    <van-popup v-model:show="showCreate" position="bottom" round :style="{ height: '85%' }">
      <div class="form-wrap">
        <h3>{{ editing ? '编辑人员' : '添加人员' }}</h3>
        <van-field v-model="form.username" label="用户名" placeholder="请输入用户名" :disabled="editing" />
        <van-field v-model="form.realName" label="姓名" placeholder="请输入姓名" />
        <van-field
          v-if="!editing"
          v-model="form.initialPassword"
          type="password"
          label="初始密码"
          placeholder="至少8位含字母数字"
        />
        <van-field label="角色" is-link readonly :model-value="roleName" @click="showRolePicker = true" />
        <van-field
          v-if="userStore.isAdmin"
          label="项目"
          is-link
          readonly
          :model-value="projectName"
          @click="showProjectPicker = true"
        />
        <van-field v-model="form.phone" label="手机号" placeholder="可选" />
        <van-field v-model="form.remark" label="备注" placeholder="可选" />
        <van-field v-if="userStore.isAdmin" name="isProjectAdmin" label="项目管理员">
          <template #input>
            <van-switch v-model="form.isProjectAdmin" :active-value="1" :inactive-value="0" />
          </template>
        </van-field>
        <van-field name="status" label="是否有效">
          <template #input>
            <van-switch v-model="form.status" :active-value="1" :inactive-value="0" />
          </template>
        </van-field>
        <van-field
          label="失效日期"
          is-link
          readonly
          :model-value="inactiveDateText"
          placeholder="用户失效时填写"
          @click="showDatePicker = true"
        />
        <div class="form-actions">
          <van-button round block type="primary" @click="onSubmit">保存</van-button>
          <van-button v-if="editing" round block type="warning" @click="openResetPassword">重置密码</van-button>
          <van-button v-if="editing && currentUser?.username !== 'admin'" round block type="danger" @click="remove">删除</van-button>
        </div>
      </div>
    </van-popup>

    <van-popup v-model:show="showRolePicker" position="bottom" round>
      <van-picker
        :columns="roleColumns"
        :default-index="roleIndex"
        @confirm="onRoleSelect"
        @cancel="showRolePicker = false"
      />
    </van-popup>

    <van-popup v-model:show="showProjectPicker" position="bottom" round>
      <van-picker
        :columns="projectColumns"
        :default-index="projectIndex"
        @confirm="onProjectSelect"
        @cancel="showProjectPicker = false"
      />
    </van-popup>

    <van-popup v-model:show="showDatePicker" position="bottom" round>
      <van-date-picker
        v-model="datePickerValue"
        title="选择失效日期"
        @confirm="onDateConfirm"
        @cancel="showDatePicker = false"
      />
    </van-popup>

    <van-popup v-model:show="showResetPwd" position="bottom" round :style="{ height: '40%' }">
      <div class="form-wrap">
        <h3>重置密码</h3>
        <van-field v-model="resetPwdForm.password" type="password" label="新密码" placeholder="留空则系统自动生成" />
        <div class="form-actions">
          <van-button round block type="primary" @click="onResetPassword">确认重置</van-button>
          <van-button round block @click="showResetPwd = false">取消</van-button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { showToast, showConfirmDialog } from 'vant'
import { useUserStore } from '@/stores/user'
import { getUsers, createUser, updateUser, deleteUser, resetPassword } from '@/api/user'
import { getRoles } from '@/api/role'
import { getProjects } from '@/api/project'
import { withLoading } from '@/utils/loading'

const userStore = useUserStore()
const list = ref<any[]>([])
const roles = ref<any[]>([])
const projects = ref<any[]>([])
const showCreate = ref(false)
const showRolePicker = ref(false)
const showProjectPicker = ref(false)
const showResetPwd = ref(false)
const editing = ref(false)
const currentUser = ref<any>(null)

const form = reactive({
  id: 0,
  username: '',
  realName: '',
  initialPassword: '',
  roleId: 0,
  projectId: null as number | null,
  phone: '',
  remark: '',
  isProjectAdmin: 0,
  status: 1,
  inactiveDate: '',
})

const resetPwdForm = reactive({
  password: '',
})

const showDatePicker = ref(false)
const datePickerValue = ref<string[]>([])

const roleColumns = computed(() => {
  return roles.value.map((r: any) => ({ text: r.name, value: Number(r.id) }))
})

const roleName = computed(() => {
  const role = roles.value.find((r: any) => Number(r.id) === form.roleId)
  return role?.name || '请选择'
})

const projectColumns = computed(() => {
  return projects.value.map((p: any) => ({ text: p.name, value: Number(p.id) }))
})

const projectName = computed(() => {
  const project = projects.value.find((p: any) => Number(p.id) === form.projectId)
  return project?.name || (userStore.isAdmin ? '请选择' : userStore.currentProject?.name || '默认')
})

const inactiveDateText = computed(() => {
  return form.inactiveDate || '请选择'
})

const roleIndex = computed(() => {
  return roleColumns.value.findIndex((c: any) => c.value === form.roleId)
})

const projectIndex = computed(() => {
  return projectColumns.value.findIndex((c: any) => c.value === form.projectId)
})

const loadUsers = async () => {
  const res = await getUsers()
  list.value = res.list
}

const loadRoles = async () => {
  roles.value = await getRoles()
}

const loadProjects = async () => {
  if (userStore.isAdmin) {
    projects.value = await getProjects()
  }
}

const resetForm = () => {
  form.id = 0
  form.username = ''
  form.realName = ''
  form.initialPassword = ''
  form.roleId = 0
  form.projectId = userStore.isAdmin ? null : (userStore.userInfo?.projectId || null)
  form.phone = ''
  form.remark = ''
  form.isProjectAdmin = 0
  form.status = 1
  form.inactiveDate = ''
  datePickerValue.value = []
}

const create = () => {
  editing.value = false
  currentUser.value = null
  resetForm()
  showCreate.value = true
}

const edit = (user: any) => {
  editing.value = true
  currentUser.value = user
  form.id = Number(user.id)
  form.username = user.username
  form.realName = user.realName
  form.initialPassword = ''
  form.roleId = Number(user.roleId)
  form.projectId = user.projectId || null
  form.phone = user.phone || ''
  form.remark = user.remark || ''
  form.isProjectAdmin = user.isProjectAdmin ? 1 : 0
  form.status = user.status ?? 1
  form.inactiveDate = user.inactiveDate || ''
  datePickerValue.value = form.inactiveDate ? form.inactiveDate.split('-') : []
  showCreate.value = true
}

const onRoleSelect = ({ selectedOptions }: any) => {
  form.roleId = selectedOptions[0].value
  showRolePicker.value = false
}

const onProjectSelect = ({ selectedOptions }: any) => {
  form.projectId = selectedOptions[0].value
  showProjectPicker.value = false
}

const onDateConfirm = ({ selectedValues }: any) => {
  form.inactiveDate = selectedValues.join('-')
  showDatePicker.value = false
}

const onSubmit = async () => {
  const payload: any = {
    realName: form.realName,
    roleId: form.roleId,
    phone: form.phone,
    remark: form.remark,
    status: form.status,
    inactiveDate: form.inactiveDate || null,
  }

  if (userStore.isAdmin) {
    payload.isProjectAdmin = form.isProjectAdmin === 1
    payload.projectId = form.projectId
  }

  if (editing.value) {
    await withLoading(() => updateUser(form.id, payload))
  } else {
    await withLoading(() =>
      createUser({
        username: form.username,
        realName: form.realName,
        initialPassword: form.initialPassword,
        roleId: form.roleId,
        projectId: userStore.isAdmin ? form.projectId : (userStore.userInfo?.projectId || null),
        phone: form.phone,
        remark: form.remark,
        isProjectAdmin: userStore.isAdmin ? (form.isProjectAdmin === 1) : false,
        status: form.status,
        inactiveDate: form.inactiveDate || null,
      }),
    )
  }
  showToast('保存成功')
  showCreate.value = false
  loadUsers()
}

const remove = async () => {
  if (currentUser.value?.username === 'admin') {
    showToast('系统管理员账号不允许删除')
    return
  }
  await showConfirmDialog({
    title: '确认删除',
    message:
      '删除该人员将同时删除其排班记录和换班记录，且无法恢复。是否继续？',
  })
  await withLoading(() => deleteUser(form.id), '删除中...')
  showToast('删除成功')
  showCreate.value = false
  loadUsers()
}

const openResetPassword = () => {
  resetPwdForm.password = ''
  showResetPwd.value = true
}

const onResetPassword = async () => {
  const res: any = await withLoading(() => resetPassword(form.id, resetPwdForm.password), '重置中...')
  showToast(`密码已重置：${res.password}`)
  showResetPwd.value = false
}

onMounted(() => {
  loadUsers()
  loadRoles()
  loadProjects()
})
</script>

<style scoped>
.admin-users {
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
