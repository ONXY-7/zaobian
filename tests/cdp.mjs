/** 极简 Chrome DevTools Protocol 客户端：仅用于本地 UI 冒烟测试，无第三方依赖。 */

import fs from 'node:fs';

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function getPageTarget(port = 9333, baseUrl = 'http://127.0.0.1:8787') {
  const res = await fetch(`http://127.0.0.1:${port}/json`);
  const targets = await res.json();
  return targets.find((target) => target.type === 'page' && target.url.startsWith(baseUrl))
    || targets.find((target) => target.type === 'page' && target.url === 'about:blank')
    || targets.find((target) => target.type === 'page');
}

export class CDP {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.consoleErrors = [];
    this.exceptions = [];
    this.logErrors = [];
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);
      const timer = setTimeout(() => reject(new Error('WebSocket 连接超时')), 8000);
      this.ws.addEventListener('open', () => {
        clearTimeout(timer);
        resolve();
      });
      this.ws.addEventListener('error', (event) => {
        clearTimeout(timer);
        reject(new Error(`WebSocket 连接失败：${event.message || 'unknown'}`));
      });
      this.ws.addEventListener('close', () => {
        for (const pending of this.pending.values()) {
          pending.reject(new Error(`CDP 连接已关闭：${pending.method}`));
        }
        this.pending.clear();
      });
      this.ws.addEventListener('message', (event) => {
        const text = typeof event.data === 'string' ? event.data : Buffer.from(event.data).toString('utf8');
        const msg = JSON.parse(text);
        if (msg.id) {
          const pending = this.pending.get(msg.id);
          if (!pending) return;
          this.pending.delete(msg.id);
          if (msg.error) pending.reject(new Error(`${pending.method}: ${msg.error.message}`));
          else pending.resolve(msg.result);
          return;
        }
        if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
          this.consoleErrors.push(msg.params.args.map((arg) => arg.value ?? arg.description ?? '').join(' '));
        }
        if (msg.method === 'Runtime.exceptionThrown') {
          const detail = msg.params.exceptionDetails;
          this.exceptions.push(detail.exception?.description || detail.text || 'unknown exception');
        }
        if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
          this.logErrors.push(`${msg.params.entry.text} ${msg.params.entry.url || ''}`.trim());
        }
        const handlers = this.listeners.get(msg.method) || [];
        for (const handler of handlers) handler(msg.params);
      });
    });
  }

  send(method, params = {}, timeoutMs = 20000) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (!this.pending.has(id)) return;
        this.pending.delete(id);
        reject(new Error(`CDP 调用超时（${timeoutMs}ms）：${method}`));
      }, timeoutMs);
      this.pending.set(id, {
        method,
        resolve: (value) => { clearTimeout(timer); resolve(value); },
        reject: (error) => { clearTimeout(timer); reject(error); }
      });
      try {
        this.ws.send(JSON.stringify({ id, method, params }));
      } catch (error) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(error);
      }
    });
  }

  on(method, handler) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(handler);
  }

  close() {
    try { this.ws?.close(); } catch { /* noop */ }
  }

  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true
    });
    if (result.exceptionDetails) {
      const description = result.exceptionDetails.exception?.description || result.exceptionDetails.text;
      throw new Error(`页面脚本执行失败：${description}`);
    }
    return result.result?.value;
  }

  async waitFor(expression, { timeout = 8000, interval = 60 } = {}) {
    const start = Date.now();
    let last;
    while (Date.now() - start < timeout) {
      try {
        last = await this.evaluate(expression);
        if (last) return last;
      } catch (error) {
        last = error.message;
      }
      await sleep(interval);
    }
    throw new Error(`等待条件超时：${expression}（最后结果：${JSON.stringify(last)}）`);
  }

  async waitText(text, { timeout = 8000 } = {}) {
    const needle = JSON.stringify(text);
    return this.waitFor(`document.body.innerText.includes(${needle})`, { timeout });
  }

  async navigate(url) {
    await this.send('Page.navigate', { url });
    await this.waitFor("document.readyState === 'complete'", { timeout: 12000 });
    await sleep(250);
  }

  async reload() {
    await this.send('Page.reload', { ignoreCache: false });
    await this.waitFor("document.readyState === 'complete'", { timeout: 12000 });
    await sleep(300);
  }

  async setViewport(width, height, { mobile = true } = {}) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile,
      screenWidth: width,
      screenHeight: height
    });
    await this.send('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: 5 });
  }

  async screenshot(filePath, { fullPage = false } = {}) {
    let params = { format: 'png', fromSurface: true };
    if (fullPage) {
      const metrics = await this.send('Page.getLayoutMetrics');
      const width = Math.ceil(metrics.cssContentSize.width);
      const height = Math.ceil(metrics.cssContentSize.height);
      params = {
        ...params,
        captureBeyondViewport: true,
        clip: { x: 0, y: 0, width, height: Math.min(height, 6000), scale: 1 }
      };
    }
    const result = await this.send('Page.captureScreenshot', params, fullPage ? 15000 : 12000);
    fs.mkdirSync(filePath.replace(/[\\/][^\\/]+$/, ''), { recursive: true });
    fs.writeFileSync(filePath, Buffer.from(result.data, 'base64'));
    return filePath;
  }

  async setOffline(offline) {
    await this.send('Network.enable');
    await this.send('Network.emulateNetworkConditions', {
      offline,
      latency: 0,
      downloadThroughput: offline ? 0 : -1,
      uploadThroughput: offline ? 0 : -1
    });
  }
}
