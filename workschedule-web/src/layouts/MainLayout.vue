<template>
  <div class="main-layout">
    <van-nav-bar
      :title="(route.meta.title as string) || '排班系统'"
      left-text="菜单"
      left-arrow
      @click-left="showMenu = true"
    >
      <template #right>
        <div v-if="userStore.isAdmin" class="project-selector">
          <van-dropdown-menu active-color="#1989fa" :z-index="200">
            <van-dropdown-item
              v-model="selectedProjectIdProxy"
              :options="projectOptions"
            />
          </van-dropdown-menu>
        </div>
        <div v-else-if="userStore.currentProject" class="project-name">
          {{ userStore.currentProject.name }}
        </div>
      </template>
    </van-nav-bar>

    <div class="page-content">
      <router-view />
    </div>

    <van-tabbar v-model="activeTab" route safe-area-inset-bottom z-index="100">
      <van-tabbar-item to="/dashboard" icon="home-o">首页</van-tabbar-item>
      <van-tabbar-item to="/my-schedule" icon="calendar-o">我的排班</van-tabbar-item>
      <van-tabbar-item to="/all-schedule" icon="friends-o">总排班</van-tabbar-item>
      <van-tabbar-item to="/swaps" icon="exchange">换班</van-tabbar-item>
      <van-tabbar-item to="/profile" icon="user-o">我的</van-tabbar-item>
    </van-tabbar>

    <van-popup v-model:show="showMenu" position="left" :style="{ width: '70%', height: '100%' }">
      <div class="menu-panel">
        <div class="menu-header">
          <div class="user-name">{{ userStore.userInfo?.realName || '未登录' }}</div>
          <div class="user-role">
            {{ userStore.isAdmin ? '系统管理员' : userStore.isProjectAdmin ? '项目管理员' : userStore.userInfo?.role?.name || '' }}
          </div>
          <div v-if="userStore.currentProject" class="user-project">
            项目：{{ userStore.currentProject.name }}
          </div>
        </div>
        <van-cell title="首页" icon="home-o" to="/dashboard" @click="showMenu = false" />
        <van-cell title="我的排班" icon="calendar-o" to="/my-schedule" @click="showMenu = false" />
        <van-cell title="总排班" icon="friends-o" to="/all-schedule" @click="showMenu = false" />
        <van-cell title="换班申请" icon="exchange" to="/swaps" @click="showMenu = false" />
        <van-cell title="排班统计" icon="chart-trending-o" to="/admin/schedule-statistics" @click="showMenu = false" />
        <template v-if="userStore.canManage">
          <van-divider>管理</van-divider>
          <van-cell v-if="userStore.isAdmin" title="项目管理" icon="points" to="/admin/projects" @click="showMenu = false" />
          <van-cell title="人员管理" icon="manager-o" to="/admin/users" @click="showMenu = false" />
          <van-cell title="角色管理" icon="cluster-o" to="/admin/roles" @click="showMenu = false" />
          <van-cell title="值班类型" icon="label-o" to="/admin/shift-types" @click="showMenu = false" />
          <van-cell title="排班规则" icon="orders-o" to="/admin/schedule-rules" @click="showMenu = false" />
          <van-cell title="初始化模板" icon="description-o" to="/admin/schedule-templates" @click="showMenu = false" />
          <van-cell title="系统设置" icon="setting-o" to="/admin/settings" @click="showMenu = false" />
        </template>
        <div class="logout-wrap">
          <van-button round block type="danger" @click="logout">退出登录</van-button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { getProjects } from '@/api/project'

const route = useRoute()
const userStore = useUserStore()
const activeTab = ref(0)
const showMenu = ref(false)
const projects = ref<any[]>([])

const projectOptions = computed(() => [
  { text: '全部项目', value: 0 },
  ...projects.value.map((p: any) => ({ text: p.name, value: p.id })),
])

const selectedProjectIdProxy = computed({
  get: () => userStore.selectedProjectId || 0,
  set: (value: number) => {
    userStore.setSelectedProjectId(value || null)
    // 切换项目后刷新页面，让当前管理页面重新加载对应项目数据
    window.location.reload()
  },
})

const loadProjects = async () => {
  if (!userStore.isAdmin) return
  projects.value = await getProjects()
}

const logout = () => {
  showMenu.value = false
  userStore.logout()
}

watch(
  () => route.path,
  (path) => {
    const map: Record<string, number> = {
      '/dashboard': 0,
      '/my-schedule': 1,
      '/all-schedule': 2,
      '/swaps': 3,
      '/profile': 4,
    }
    activeTab.value = map[path] ?? -1
  },
  { immediate: true },
)

onMounted(() => {
  loadProjects()
})
</script>

<style scoped>
.main-layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.project-selector {
  width: 120px;
}

.project-selector :deep(.van-dropdown-menu__bar) {
  height: 36px;
  background: transparent;
  box-shadow: none;
}

.project-selector :deep(.van-dropdown-menu__title) {
  color: #1989fa;
  font-size: 14px;
}

.project-name {
  font-size: 14px;
  color: #1989fa;
  max-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.page-content {
  flex: 1;
  padding-bottom: 60px;
  background: #f5f5f5;
}

.menu-panel {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.menu-header {
  padding: 40px 16px 24px;
  background: linear-gradient(135deg, #1989fa, #39a9fa);
  color: #fff;
}

.user-name {
  font-size: 20px;
  font-weight: bold;
}

.user-role {
  font-size: 14px;
  opacity: 0.9;
  margin-top: 4px;
}

.user-project {
  font-size: 13px;
  opacity: 0.85;
  margin-top: 4px;
}

.logout-wrap {
  margin-top: auto;
  padding: 16px;
}
</style>
