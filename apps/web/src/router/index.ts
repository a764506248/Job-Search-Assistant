import { createRouter, createWebHistory } from 'vue-router'
import { api } from '../services/api'
import { updatePageSeo } from '../seo'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: () => import('../views/landing/LandingView.vue'), meta: { title: 'AI 求职助手', public: true, indexable: true } },
    { path: '/boss-auto-apply', name: 'boss-auto-apply', component: () => import('../views/landing/KeywordLandingView.vue'), meta: { title: 'BOSS直聘自动投递工具', public: true, indexable: true } },
    { path: '/auto-resume-tool', name: 'auto-resume-tool', component: () => import('../views/landing/KeywordLandingView.vue'), meta: { title: '自动投简历工具', public: true, indexable: true } },
    { path: '/resume-job-match', name: 'resume-job-match', component: () => import('../views/landing/KeywordLandingView.vue'), meta: { title: '简历职位匹配工具', public: true, indexable: true } },
    { path: '/self-hosted', name: 'self-hosted', component: () => import('../views/landing/KeywordLandingView.vue'), meta: { title: '开源求职助手', public: true, indexable: true } },
    { path: '/login', name: 'login', component: () => import('../views/auth/LoginView.vue'), meta: { title: '登录', public: true } },
    { path: '/register', name: 'register', component: () => import('../views/auth/RegisterView.vue'), meta: { title: '注册', public: true } },
    { path: '/overview', name: 'overview', component: () => import('../views/dashboard/OverviewView.vue'), meta: { title: '工作台' } },
    { path: '/metrics', name: 'metrics', component: () => import('../views/metrics/MetricsView.vue'), meta: { title: '数据指标' } },
    { path: '/setup', name: 'setup', component: () => import('../views/setup/SetupView.vue'), meta: { title: '安装向导' } },
    { path: '/automation', name: 'automation', component: () => import('../views/automation/AutomationView.vue'), meta: { title: '自动投递' } },
    { path: '/codex-delivery', name: 'codex-delivery', component: () => import('../views/codex-delivery/CodexDeliveryView.vue'), meta: { title: 'BOSS 手机逐岗投递' } },
    { path: '/jobs', name: 'jobs', component: () => import('../views/jobs/JobsView.vue'), meta: { title: '职位快照' } },
    { path: '/analysis', name: 'analysis', component: () => import('../views/analysis/AnalysisView.vue'), meta: { title: '职位分析' } },
    { path: '/profile', name: 'profile', component: () => import('../views/profile/ProfileView.vue'), meta: { title: '个人档案' } },
    { path: '/projects', name: 'projects', component: () => import('../views/library/ProjectsView.vue'), meta: { title: '项目库' } },
    { path: '/resumes', name: 'resumes', component: () => import('../views/library/ResumesView.vue'), meta: { title: '简历库' } },
    { path: '/templates', name: 'templates', component: () => import('../views/resume/TemplatesView.vue'), meta: { title: '简历模板' } },
    { path: '/rules', name: 'rules', component: () => import('../views/library/RulesView.vue'), meta: { title: '匹配规则' } },
    { path: '/models', name: 'models', component: () => import('../views/library/ModelsView.vue'), meta: { title: '模型配置' } },
    { path: '/admin/users', name: 'admin-users', component: () => import('../views/admin/AdminUsersView.vue'), meta: { title: '用户管理', adminOnly: true } },
    { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('../views/landing/NotFoundView.vue'), meta: { title: '页面不存在', public: true } },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach(async (to) => {
  if (to.meta.public) return true
  if (!localStorage.getItem('jsa_access_token')) return { name: 'login' }
  try {
    const result = await api.me()
    if (to.meta.adminOnly && !result.user.isAdmin) return { name: 'automation' }
    return true
  } catch {
    return { name: 'login' }
  }
})

router.afterEach((route) => {
  updatePageSeo(route.path, route.meta.indexable === true, String(route.meta.title || '登录使用'))
})

export default router
