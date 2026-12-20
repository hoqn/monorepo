import { handleRequest, runSchedule, type Env } from './app';

/** Worker 진입점. 이 모듈은 핸들러만 내보낸다(다른 이름을 내보내면 workerd가 거절한다) */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return handleRequest(request, env);
  },
  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(
      runSchedule(env, new Date(controller.scheduledTime)).then((r) => {
        console.log(JSON.stringify({ event: 'schedule', ...r }));
      }),
    );
  },
} satisfies ExportedHandler<Env>;
