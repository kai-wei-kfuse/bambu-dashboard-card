# Bambu Dashboard Card

一套用于 Home Assistant 的拓竹多机可视化仪表盘，包含可复用的原生自定义卡片和完整仪表盘配置。

**[v0.2.0](https://github.com/kai-wei-kfuse/bambu-dashboard-card/releases/tag/v0.2.0) 新增创想三维只读监控**，可与拓竹同屏查看任务、进度、预计完成时间、喷嘴与热床温度和故障码。面板内置 [60 份语言包](docs/installation.md#languages)，默认跟随 HA，也可以在编辑器里切换。感谢 @Ralle1968 贡献德语翻译。多数新增语言使用了机器翻译，欢迎校正。

1. 在 HACS 安装 Creality WebSocket Integration。若 HACS 提示需要重启，请重启 HA。本次验证使用的集成版本 0.9.10 要求 HA 2026.7.0 或更高版本。
2. 在「设置 → 设备与服务 → 添加集成」中搜索该集成，填写打印机局域网 IP。确认打印状态和温度会更新，仅添加设备成功不足以确认兼容。
3. 在 HACS 中将面板更新到 v0.2.0，刷新前端即可保留原有仪表盘。使用手动筛选时需在编辑器勾选新设备。摄像头单独接入 HA 后，在该打印机的「外接摄像头」中选择。

**尚未发布的更新**：可单独设置[打印机故障提醒](docs/installation.md#fault-reminders)，在总览[添加工作室摄像头](docs/installation.md#studio-camera)，隐藏没有接镜头的画面，或打开[指定拓竹打印机的连接设置](docs/installation.md#switch-a-bambu-printer-between-lan-and-cloud)。这些功能不包含在 v0.2.0 中。

已在 HA 2026.10.2 上验证 A1 / AMS Lite 和 Ender-3 V3 Mega（F027）的实机数据。实体打印控制和更多机型仍待真机验收。

[English](README.md) · [通过 HACS 添加](https://my.home-assistant.io/redirect/hacs_repository/?owner=kai-wei-kfuse&repository=bambu-dashboard-card&category=plugin) · [反馈问题](https://github.com/kai-wei-kfuse/bambu-dashboard-card/issues/new/choose)

已进入 **HACS 默认商店**，可在 HACS 中直接搜索 **Bambu Dashboard Card** 安装（或点击上方直达链接）。若本机 HACS 目录尚未同步，仍可通过“自定义仓库”添加作为备用方式。详见[安装说明](docs/installation.md)和[分发与推广](docs/distribution.md)。

![多机开发预览](docs/images/overview.jpg)

截图使用明确标识的合成数据和摄像头示意图，不包含真实家庭环境。

## 功能

- 自动发现多台打印机、关联 AMS 和外置料盘。
- 多机总览、单机详情、摄像头和耗材状态。
- 首页可按任务中、异常、空闲、离线筛选；点击告警可直接定位并临时展开对应信息块。
- 首页和详情均可选择已接入 HA 的外接摄像头，区分自带/外接来源；暂无设备时显示接入指引。
- 详情信息块支持整块拖动、显隐、默认折叠和普通/宽卡；支持箭头排序、取消及恢复默认，每台打印机的布局独立保存到 HA 账号。
- 告警中心显示 HMS、打印错误和官方排查链接；设备与连接卡显示 Wi-Fi、连接模式、SD 卡、喷嘴和固件信息。
- 温度曲线可切换 1/6/24 小时、开关各条曲线，支持鼠标、触摸和键盘读数；状态事件显示最近 24 小时。每分钟或手动刷新，无记录和读取失败分别提示。
- 当前任务显示打印阶段，实时参数补充热端风扇转速。
- 所有集成实体和属性的搜索与详情，不把未知值当成零。
- 开始新打印、暂停、恢复、停止、速度和灯光控制。
- 缓存项目、下载、3MF 元数据校验、文件检查/上传与再次打印。
- 响应式布局、HA 明暗主题、可视化配置。

拓竹数据和控制命令经过 ha-bambulab。创想三维通过 ha_creality_ws 读取数据，不使用拓竹的控制、AMS、缓存项目或完成提醒。开发版支持两种品牌的故障提醒，通过 HA 自动化发送，关闭页面后仍然有效。外接画面使用 HA 摄像头实体。卡片不建立额外 MQTT 连接，也不保存打印机或摄像头密码。

请先阅读[安装说明](docs/installation.md)。完整仪表盘配置位于 [dashboards/bambu-dashboard.yaml](dashboards/bambu-dashboard.yaml)。

## 最近文件与打印历史

文件列表展示插件保留的缓存项目，排序时间是缓存文件修改时间。这不是完整打印历史。完整云端历史与持久化不属于当前版本范围。

0 字节的文件会单独标记，无法下载或重打，不影响其他项目。修复缓存后刷新列表即可恢复操作。感谢 @normanrade 提供复现步骤。

温度趋势和近期事件读取 HA History / Recorder 已记录的对应打印机实体。近期事件是状态变化，不是完整打印履历；卡片不会修改 Recorder 配置。累计使用时长来自集成估算，不代表部件寿命。详见[诊断与历史说明](docs/installation.md#diagnostics-and-recorded-history)。

## 开发

```sh
npm ci
npm run test
npm run typecheck
npm run build
```

使用 MIT 许可。项目是社区开发，与拓竹官方无隶属关系。
