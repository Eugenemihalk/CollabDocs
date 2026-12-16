import { request, type FullConfig } from '@playwright/test';
import { waitForAuthBudget } from './auth-budget';
export default async function setup(config: FullConfig) {
  const api = await request.newContext({
    baseURL: config.projects[0].use.baseURL,
  });
  try {
    await waitForAuthBudget(api, 38);
  } finally {
    await api.dispose();
  }
}
