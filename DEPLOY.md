# 部署自己的管理页面

前端仓库：[L-long1119/edge-view](https://github.com/L-long1119/edge-view)

静态站点：https://l-long1119.github.io/edge-view/

## 启用 GitHub Pages

1. 使用仓库所有者或有管理员权限的账号打开 [Pages 设置](https://github.com/L-long1119/edge-view/settings/pages)。
2. 在 **Build and deployment → Source** 选择 **GitHub Actions**。
3. 仓库已有 `.github/workflows/static.yml`。保存设置后，在 Actions 中重新运行失败的部署，或推送前端修改触发新部署。

若设置页面显示 404，当前账号可能没有仓库管理权限，需要由仓库所有者 `L-long1119` 开启。

`Setup Pages` 报 `Get Pages site failed / Not Found` 时，先确认这里已启用 Pages；这不是前端 HTML 的构建错误。

工作流分为 `build`（打包上传）和 `deploy`（发布），每次上传使用包含运行 ID 和尝试次数的独立产物名，部署从 `build` 输出读取名称。部署失败时可选择 **Re-run failed jobs**，复用成功上传的产物；无需重新上传同名文件。工作流修改后需要推送新的提交，重跑旧运行仍使用旧版工作流。

## 与 Worker 对接

Worker 项目的 `_worker.js` 使用：

```js
const Pages静态页面 = 'https://l-long1119.github.io/edge-view';
```

这个项目当前没有实现 `ADMIN_PAGES` 或 `PAGES_STATIC` 环境变量覆盖，修改地址应修改上述常量并重新部署 Worker。

页面模板对应 `/login/`、`/admin/`、`/noADMIN/` 和 `/noKV/`。模板从自己的 Pages 站点获取，浏览器中的登录、管理 API 和订阅请求仍访问 **Worker 域名**。

后台节点链接使用 `/admin/config.json` 中的 `LINK` 和 `优选订阅生成.TOKEN` 生成，提供主订阅、自适应、Base64、Clash 和 sing-box 格式。当前不包含独立订阅、流量配额或多用户凭据管理。

**DO 分流** 从 `/admin/config.json` 的 `DO_DOMAINS` 加载列表，从 `DO_SETTINGS` 加载空闲超时、下载限速和限速起点，通过已登录的 `PUT /admin/do-routing.json` 一起保存。请同时更新 Worker 后端和前端；旧后端没有该接口。列表独立存放在 KV 的 `do-routing.json`，环境变量仅作为首次保存前的初始值。支持每行一个域名和 `*.example.com`，清空并保存可关闭分流。更改作用于新连接，跨地区同步可能有短暂延迟。

## 验证

- Pages 部署成功后，确认站点下的 `login/` 和 `admin/` 返回 HTML。
- 在 Worker 域名访问 `/login`，登录后打开 `/admin`。
- 检查配置加载、复制链接和二维码；订阅 URL 应指向 Worker 域名。
- 设置页不包含访问开关；管理操作仍需登录，代理连接仍校验协议凭据。
- 在 DO 分流中保存域名、空闲超时和限速参数，刷新检查回显；清空并保存白名单后，刷新仍应为空。
- 仓库中的示例 JSON 不是线上配置，真实配置来自 Worker 和 KV。
