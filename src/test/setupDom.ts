/**
 * 组件 / 端到端测试的 DOM 环境补丁：由 jsdom 环境的测试文件显式导入，lib 层 node 测试不受影响。
 */
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

if (typeof window !== 'undefined' && typeof HTMLDialogElement !== 'undefined') {
  // jsdom 尚未实现原生 dialog 的模态方法，这里用 open 属性做最小模拟。
  const proto = HTMLDialogElement.prototype as HTMLDialogElement & {
    showModal: () => void;
    close: () => void;
  };
  if (typeof proto.showModal !== 'function') {
    proto.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    proto.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  }

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });
}
