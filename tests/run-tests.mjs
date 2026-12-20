// 在一个 Node 进程里依次注册两组 node:test 测试，兼容受限环境（无需子进程）。
import './logic.test.mjs';
import './ui.test.mjs';
