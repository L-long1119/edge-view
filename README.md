# edge-view 管理页面

这是供 `worker_913` 使用的自托管静态页面。站点地址为：

https://l-long1119.github.io/edge-view/

真实后台仍从 **Worker 域名的 `/admin`** 进入。GitHub Pages 只提供 HTML 模板，登录、配置和订阅数据由 Worker 提供。

- `admin/index.html`：管理后台，提供节点链接、自适应订阅、Base64、Clash 和 sing-box 订阅。
- 登录后的设置页在「高级配置」左侧提供「开启访问／关闭访问」。代理访问首次默认关闭，状态由 Worker 保存。
- 后台的 **DO 分流** 支持添加、删除和保存域名，支持 `*.example.com`；清空并保存可关闭分流。需要同时更新 Worker 后端。
- `admin/qrcode.min.js`：随站点托管的 QRCode.js 二维码库，MIT 许可见相邻的 `qrcode.LICENSE.txt`。
- `login/index.html`：登录页。
- `noADMIN/index.html`、`noKV/index.html`：缺少配置时的提示页。

当前页面使用 `worker_913` 已有的主订阅，不依赖多订阅管理接口。

部署步骤及失败排查见 [DEPLOY.md](DEPLOY.md)。

本地检查：

```sh
node --test test/*.test.mjs
```
