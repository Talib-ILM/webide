import { init } from './app';

async function main(): Promise<void> {
  try {
    await init();
  } catch (err) {
    console.error('Failed to initialize WebIDE:', err);
    const app = document.getElementById('app')!;
    app.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:center;height:100vh;padding:40px;text-align:center;">
        <div>
          <h2 style="font-size:24px;font-weight:400;margin-bottom:12px;">Initialization Error</h2>
          <p style="color:var(--text-secondary);">${err instanceof Error ? err.message : 'Unknown error'}</p>
        </div>
      </div>
    `;
  }
}

main();
