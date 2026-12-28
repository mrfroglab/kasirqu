export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { scheduleJobs } = await import("./lib/cron");
    scheduleJobs();
  }
}
