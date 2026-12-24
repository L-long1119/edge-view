# edge-view 管理页面

这是供 `EdgePilot` 使用的自托管静态页面。站点地址为：

https://l-long1119.github.io/edge-view/

真实后台仍从 **Worker 域名的 `/admin`** 进入。GitHub Pages 只提供 HTML 模板，登录、配置和订阅数据由 Worker 提供。

- `admin/index.html`：管理后台，提供节点链接、自适应订阅、Base64、Clash 和 sing-box 订阅。
- 后台的 **DO 分流** 支持白名单、空闲超时、下载限速和限速起点；清空白名单可关闭分流。配置由 Worker 保存到 KV，对新连接生效。
- `admin/qrcode.min.js`：随站点托管的 QRCode.js 二维码库，MIT 许可见相邻的 `qrcode.LICENSE.txt`。
- `login/index.html`：登录页。
- `noADMIN/index.html`、`noKV/index.html`：缺少配置时的提示页。

当前页面使用 `EdgePilot` 已有的主订阅，不依赖多订阅管理接口。

部署步骤及失败排查见 [DEPLOY.md](DEPLOY.md)。
