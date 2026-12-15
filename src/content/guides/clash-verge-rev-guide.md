---
title: "Clash Verge Rev 机场订阅教程：从核心架构、覆写脚本到 TUN 透明代理的完整工程指南"
description: "面向桌面端用户的 Clash Verge Rev 深度使用手册。系统拆解安装包架构选择、机场订阅导入、User-Agent 协商机制、YAML 与 JavaScript 全局覆写、系统服务模式与 TUN 虚拟网卡配置、DNS 防泄露策略及多品牌协议兼容核查。"
category: "机场使用"
updatedAt: "2026-12-15"
readingTime: "24 分钟"
faqs:
  - q: "Clash Verge Rev 与早期已停更的 Clash Verge 或 Clash for Windows 有什么本质区别？"
    a: "Clash for Windows 已于 2023 年底停止维护，早期原版 Clash Verge 也已停止更新。Clash Verge Rev 是社区接手维护的活跃分支，界面层基于 Rust 与 Tauri 框架重构，内存占用显著低于 Electron 应用；代理内核默认集成持续演进的 Mihomo（原 Clash.Meta），原生支持 VLESS Reality、Hysteria2、TUIC v5、Shadowsocks-2022 等现代协议，并持续修复 Windows、macOS 与 Linux 的系统服务和 TUN 驱动兼容问题。"
  - q: "为什么导入机场订阅后，节点列表只显示部分节点或提示格式解析失败？"
    a: "常见原因有三类：第一，复制的是机场网页面板登录地址而非专用订阅链接；第二，客户端发送的 User-Agent 未被机场订阅后端识别为 Clash/Mihomo 内核，导致返回了 Base64 编码的通用节点文本而非 YAML 配置文件；第三，订阅链接本身被本地 DNS 污染或处于失效代理环路中，需要先关闭系统代理后直连更新，或通过面板更换备用订阅域名。"
  - q: "开启 TUN 模式后，为什么国内部分网银、企业内网或局域网 NAS 反而无法访问？"
    a: "TUN 模式会在操作系统底层创建虚拟网卡接管全系统流量，如果订阅自带的分流规则未包含内网保留网段（如 192.168.0.0/16、10.0.0.0/8）或国内直连域名集合，或者 DNS 配置使用了错误的远端解析策略，就会把本应直连局域网的数据包误送入代理隧道。可通过在设置中开启「绕过私有网络」，并在全局覆写中补充局域网直连规则与国内 DNS 分流策略来解决。"
  - q: "如何避免每次更新机场订阅时，自己修改的 DNS、分流规则或自定义节点分组被覆盖？"
    a: "不要直接编辑「配置」列表中已导入的订阅源文件，因为每次远程更新都会用服务端返回的新 YAML 覆盖本地缓存。正确做法是使用 Clash Verge Rev 内置的「全局扩展覆写配置（Merge）」或「全局扩展脚本（Script）」，或者为单个订阅绑定局部 Merge/Script。这样每次订阅更新后，软件会自动在内存中把你的自定义策略注入到最新节点列表上。"
---

在桌面端代理客户端的演进谱系中，Clash for Windows（CFW）与原版 Clash Verge 退场后，基于 Tauri 框架与 Mihomo（原 Clash.Meta）内核构建的 **Clash Verge Rev** 成为 Windows、macOS 与 Linux 平台的核心选择。相较于早期依赖 Electron 封装的客户端，Clash Verge Rev 将界面渲染交给系统原生 WebView（Windows 下为 Edge WebView2，macOS 下为 WebKit，Linux 下为 WebKitGTK），日常驻留内存通常控制在数十兆字节级别，同时通过 Rust 后端与本地提权服务（Service Mode）实现低开销的 TUN 虚拟网卡接管。

对于机场订阅用户而言，仅仅完成“粘贴链接、开启系统代理”往往只能应付基础网页浏览。面对终端命令行工具不走系统代理、游戏与桌面应用强行直连导致超时、机场更新订阅后自定义分流规则丢失、以及跨区域访问 AI 服务或流媒体触发风控等问题，必须理解 Clash Verge Rev 的配置加载链路、内核调度逻辑与操作系统网络栈的交互方式。

---

## 一、安装前架构选型与环境校验

在部署 Clash Verge Rev 之前，准确识别宿主机的 CPU 指令集架构与图形运行环境，是避免安装后白屏、闪退或内核无法启动的前提。

### 1.1 平台安装包与内核对应关系

Clash Verge Rev 的官方发布物严格区分指令集与打包形态。不同系统下的文件选择逻辑如下表所示：

| 操作系统 | 常见发行包后缀 | 适用硬件与环境 | 权限与运行特点 |
| :--- | :--- | :--- | :--- |
| **Windows 10 / 11** | `x64-setup.exe` | 绝大多数 Intel / AMD 64 位台式机与笔记本 | 标准 NSIS 安装包，支持注册开机自启与安装系统服务 |
| **Windows 10 / 11** | `x64_portable.zip` | 免安装便携需求、U 盘随身环境 | 解压即用，配置默认存放在程序目录 `.config` 下，服务模式需手动授权 |
| **Windows on ARM** | `arm64-setup.exe` | 高通骁龙 X 系列等 ARM64 架构 Windows 设备 | 避免通过 x64 转译层运行虚拟网卡驱动，防止 Wintun 驱动加载失败 |
| **macOS (Apple Silicon)** | `aarch64.dmg` | M1 / M2 / M3 / M4 系列芯片 Mac | 原生 ARM64 执行效率高，需配合内置授权工具启动 TUN |
| **macOS (Intel)** | `x64.dmg` | 2020 年及更早的 Intel 处理器 Mac | 仅适用于 x86_64 架构，不可与 aarch64 混用 |
| **Linux (Debian/Ubuntu)** | `amd64.deb` / `AppImage` | 常见桌面发行版（GNOME / KDE 等） | 需确保系统已安装 `webkit2gtk` 依赖库，Wayland 环境下建议核对托盘支持 |

Windows 用户在下载前需确认系统已存在 **Microsoft Edge WebView2 Runtime**。Windows 11 默认内置该组件；Windows 10 精简版或老旧镜像若缺失 WebView2，启动 Clash Verge Rev 时会出现窗口空白或报错退出，此时需先前往微软官方页面补装常青独立引导程序（Evergreen Bootstrapper）。

### 1.2 内核切换逻辑与版本认知

Clash Verge Rev 安装包内通常同时附带两个内核二进制文件：**Mihomo**（稳定发布版）与 **Mihomo Alpha**（预发布测试版）。两者的差异主要体现在新协议的实验性支持上：
- 若机场面板提供的节点协议为成熟的 Shadowsocks、Trojan、VMess 或标准 VLESS Reality（例如全站唯一重点主推品牌**边缘节点 EdgeNova** 采用 V2Ray、Trojan、Shadowsocks 协议，全线 IPLC 专线与统一 1.0x 倍率；以及**极连云**、**速界**、**快狸**、**大佬云**等主流专线机场），使用默认稳定的 Mihomo 内核即可获得最高的稳定性。
- 若机场刚刚上线实验性的传输层扩展（如早期版本的 AnyTLS 草案或特定 QUIC 拥塞控制参数），才需要在「设置 -> Clash 内核」中切换至 Alpha 分支进行测试。日常主力环境不建议长期停留在 Alpha 内核，以免遭遇内存泄漏或规则解析变动引发的断流。

### 1.3 软件来源核验与初次启动清理

桌面端代理客户端拥有接管全局网络流量的高权限，必须从项目官方 GitHub Releases 仓库获取安装包，切勿使用搜索引擎广告位或第三方网盘中二次打包的“汉化版”“破解版”。下载后可通过核对发布页提供的 SHA-256 校验和确认文件未被篡改。

若此前电脑上安装过 Clash for Windows、Clash Nyanpasu 或其他代理工具，初次启动 Clash Verge Rev 前应当完成三项清理：
1. 在旧客户端中取消勾选「系统代理」与「开机自启」，随后彻底退出进程。
2. 检查系统环境变量与 Windows `Internet 选项 -> 连接 -> 局域网设置`，确保代理服务器栏为空，避免旧端口（如 `7890`）残留导致浏览器报错。
3. macOS 用户若从非 App Store 来源安装且系统提示“无法验证开发者”或“文件已损坏”，在确认 SHA-256 校验无误后，需在终端中对 `/Applications/Clash Verge.app` 清除隔离属性（`xattr -cr`），并在「系统设置 -> 隐私与安全性」中点击仍要打开。

---

## 二、机场订阅获取与导入机制深度解析

导入订阅看似只是复制粘贴 URL，但背后涉及订阅后端识别、协议参数映射与更新策略控制。理解这一过程有助于从根源减少“导入失败”或“节点不全”的故障。

### 2.1 三种标准导入方式及其适用边界

在机场用户面板（例如 SSPanel、V2Board、Xboard 或定制面板）登录账号后，通常可以在仪表盘看到“一键导入”按钮与“复制订阅链接”选项。Clash Verge Rev 支持以下三种导入路径：

1. **URL 远程订阅手动导入（最推荐）**：在机场面板点击「复制 Clash 订阅链接」（部分面板标注为通用订阅或 Mihomo 订阅），切入 Clash Verge Rev 左侧「订阅（Profiles）」页面，将链接粘贴到顶部输入框，点击「导入（Import）」。这种方式最可控，方便后续在订阅卡片上修改更新间隔、查看流量余量与过期时间。
2. **浏览器协议唤醒一键导入**：点击机场面板上的「一键导入 Clash」按钮，浏览器会调用 `clash://install-config?url=...` 自定义 URL Scheme 唤醒本地客户端并自动下载配置。如果电脑上同时安装了多个 Clash 系客户端（如 FlClash 与 Clash Verge Rev 并存），Windows 注册表中的 `clash://` 协议绑定可能指向最后安装的软件，导致唤醒错乱，此时应改用方式一手动粘贴。
3. **本地 YAML 文件拖拽导入**：部分企业内网、离线环境或经过本地 Sub-Store 预处理的配置，会保存为 `.yaml` 或 `.yml` 文件。将其直接拖入「订阅」页面即可创建本地配置（Local Profile）。需注意本地配置无法通过点击刷新按钮从远端同步机场最新节点变动。

### 2.2 User-Agent 协商与订阅格式陷阱

许多新手遇到“导入后报错 `invalid yaml`”或“只有节点网址没有分流规则”，本质上是订阅服务器返回的文本格式与 Clash Verge Rev 不匹配。

主流机场订阅后端（如 Subconverter、面板内置订阅引擎）依赖 HTTP 请求头中的 `User-Agent` 判断客户端类型：
- 当请求头包含 `clash-verge` 或 `mihomo` 时，面板会返回完整的 Clash/Mihomo YAML 配置文件（包含 `proxies`、`proxy-groups`、`rules` 等完整结构）。
- 当请求头为浏览器默认值或 `v2rayN` 时，许多面板会返回一段经过 Base64 编码的纯节点 URI 列表（每行一个 `ss://`、`vmess://`、`trojan://`）。Clash Verge Rev 的订阅导入器虽然对部分通用链接有一定兼容度，但面对非标准 YAML 仍可能解析失败或缺失规则组。

在 Clash Verge Rev 的单个订阅配置右键菜单中选择「编辑信息（Edit Info）」，可以看到 **User-Agent** 自定义字段。如果机场明确要求使用 `clash.meta` 或 `mihomo` 标识才下发 Hysteria2 / VLESS Reality 等新协议节点，可在该栏位显式填入 `clash.meta` 或 `mihomo/1.18.0`，保存后重新点击刷新，即可触发机场后端下发完整的 Mihomo 专属节点表。

### 2.3 流量配额显示与更新周期设定

支持标准 HTTP 响应头规范的机场面板，会在下发订阅文件时附带 `subscription-userinfo` 响应头，包含 `upload`、`download`、`total` 与 `expire` 四个字段。Clash Verge Rev 读取该字段后，会在订阅卡片下方以进度条形式直观展示已用流量、总流量与套餐到期日期。

关于订阅更新间隔（Update Interval）：
- 机场节点的 IP、端口或中转入口域名可能因线路维护或网络波动而调整，建议将自动更新间隔设置为 **720 分钟（12 小时）或 1440 分钟（24 小时）**。
- 避免将更新间隔设得过短（例如 5 分钟或 15 分钟），高频拉取订阅不仅可能触发机场面板的频率限制（HTTP 429 Too Many Requests）或 WAF 防火墙拦截，还会频繁重置本地正在进行的节点自动测速状态。
- 对于不限时一次性流量包（例如**边缘节点 EdgeNova** 提供的 200 GB 不限时流量包），若作为低频备用线路，可关闭自动定时更新，仅在每次启用前手动点击一次刷新图标。

---

## 三、核心代理模式与分流策略实战

成功导入订阅后，在「代理（Proxies）」页面可以看到机场下发的多个策略组（常见名称如「节点选择」「自动选择」「故障转移」「流媒体」「OpenAI/AI 服务」「广告拦截」等）。要让流量按预期路径转发，必须厘清全局模式与网络接管方式的双重维度。

### 3.1 规则、全局与直连三种路由模式

Clash Verge Rev 顶部或代理页顶栏提供三种核心路由模式切换：

- **规则（Rule）**：日常主力推荐模式。内核按照订阅或覆写配置中的 `rules` 列表逐条自上而下匹配流量特征（域名关键词、Domain-Suffix、IP-CIDR、GeoIP、进程名称等）。国内网站与局域网 IP 走 `DIRECT`（直连），海外受限资源走指定代理策略组，既节省机场流量配额，又保证国内应用访问速度。
- **全局（Global）**：除少数硬编码局域网回环地址外，所有流量强制交由 `GLOBAL` 策略组处理。该模式仅建议在临时排查“是否因分流规则遗漏导致某海外网站打不开”时短时开启；长期开启全局模式会导致国内视频、网盘下载全部绕道海外服务器，不仅拖慢网速，还会迅速耗尽机场套餐流量。
- **直连（Direct）**：所有流量不经过远端代理节点，直接由本地出口发出，但保留 Clash 内核的 DNS 解析与连接记录功能。适合在完全不需要代理、又不想退出客户端时使用。

### 3.2 系统代理（System Proxy）与 TUN 模式的机制差异

很多用户容易混淆“开启代理开关”的概念。在 Clash Verge Rev 的「设置（Settings）」界面中，**系统代理**与 **TUN 模式**是两套完全独立的流量捕获机制：

| 对比维度 | 系统代理 (System Proxy) | TUN 模式 (虚拟网卡透明代理) |
| :--- | :--- | :--- |
| **工作原理** | 修改操作系统 HTTP/HTTPS/SOCKS5 代理设置，引导支持该协议的应用主动把请求发往本地 `7897` 端口 | 在内核层创建虚拟网络接口（Windows 下为 Wintun，macOS/Linux 下为 utun），接管三层 IP 数据包 |
| **权限要求** | 普通用户权限即可开启 | 需要管理员/Root 权限，桌面端推荐通过安装并启用「服务模式（Service Mode）」实现无感提权 |
| **覆盖范围** | 仅覆盖遵循系统代理设置的浏览器及部分桌面软件 | 覆盖几乎所有应用程序，包括命令行终端（curl/git/pip/npm）、游戏客户端、UWP 应用、不支持代理设定的软件 |
| **UDP 与 ICMP** | 传统 HTTP 系统代理无法有效转发游戏或语音软件的原生 UDP 数据包 | 原生支持 TCP 与 UDP 流量接管，配合支持 UDP 的节点可正常用于联机或语音 |
| **CPU 与内存开销** | 极低，仅处理应用层转发 | 略高于系统代理，因为涉及内核态与用户态的数据包拆包与重组 |
| **常见副作用** | 终端、Docker、部分客户端软件无视系统代理，导致“浏览器能开但软件连不上” | 若未配置好私有网段绕过或与本地其他 VPN、虚拟机网桥冲突，可能导致局域网通信异常 |

实操建议：
- 仅用于日常浏览器查资料、看海外视频时，开启「系统代理」已足够，轻量且几乎不会干扰开发工具或内网连接。
- 需要让命令行工具、桌面端 AI 客户端、Docker 拉取镜像、海外游戏联机工具全部走代理时，应当开启「服务模式」并启用「TUN 模式」。开启 TUN 模式后，**建议同步关闭「系统代理」**，避免部分应用同时读取系统代理与被 TUN 拦截产生不必要的协议栈绕行，除非你明确需要让某些程序通过混合端口做特殊分流。

### 3.3 服务模式（Service Mode）安装与 TUN 参数调优

在 Windows 与 Linux 上启用 TUN 模式前，需进入「设置 -> Clash 设置 -> 服务模式」，点击右侧的管理图标安装系统服务（Clash Verge Service）。安装成功后图标旁会显示绿色激活状态，此后即可直接拨动「TUN 模式」开关，无需每次以管理员身份右键启动软件。

点击「TUN 模式」旁的设置齿轮，有几个关键参数直接影响稳定性：
1. **协议栈（Stack）**：可选 `System`、`gVisor` 与 `Mixed`。Windows 下默认推荐 `Mixed`（TCP 走 System 栈，UDP 走 gVisor 栈），兼顾高吞吐量与良好的 UDP 兼容性；若在部分精简版 Windows 或特定企业安全软件环境下出现蓝屏或断网，可尝试切换为纯 `gVisor`。
2. **严格路由（Strict Route）**：勾选后内核会添加更严格的路由表规则，防止部分应用绕过 TUN 接口直接发送 DNS 请求造成泄露。但在需要连接公司内网 VPN 或使用特定虚拟化软件时，开启严格路由可能阻断内部路由，遇到内网失联时应优先尝试取消勾选。
3. **DNS 劫持（DNS Hijack）**：默认配置 `any:53` 与 `tcp://any:53`，确保所有发往 53 端口的明文 DNS 查询被截获并交由 Mihomo 内置 DNS 模块处理，这是防止 DNS 污染的核心防线。
4. **自动配置路由（Auto Route）**：保持开启状态，由内核自动向系统路由表注入接管条目并在关闭 TUN 时自动清理。

---

## 四、进阶技巧：全局覆写（Merge 与 Script）彻底掌控配置

直接修改机场下发的配置会在下次订阅更新时全部作废。Clash Verge Rev 提供的「全局扩展覆写配置（Merge）」与「全局扩展脚本（Script）」是该客户端最具工程价值的功能之一，允许用户以非侵入式的方式对任意机场订阅进行标准化改造。

### 4.1 Merge（YAML 合并）与 Script（JavaScript 编程）怎么选

- **Merge（YAML 合并）**：适合做静态参数覆盖。例如统一修改 `mixed-port` 端口号、开启 `sniffer` 域名嗅探、替换全局 `dns` 配置块、或者向 `rules` 顶部追加几条固定的 `DOMAIN-SUFFIX` 规则。Merge 语法直观，容错率高。
- **Script（JavaScript 脚本）**：适合做动态逻辑加工。例如遍历所有节点名称，自动剔除“剩余流量”“官网地址”“到期时间”等信息占位节点；按地区关键词正则匹配，自动生成“日本节点”“新加坡节点”“美国 AI 专用组”等自定义策略组；或者根据节点倍率标识（如筛选 1x 节点）动态排序。

### 4.2 实用 Merge 模板：强化域名嗅探与防 DNS 泄露

在「订阅」页面左侧或右上角打开「全局扩展覆写配置（Merge）」，可以写入以下经过验证的 YAML 片段（注意缩进为两个空格）：

```yaml
# 强化域名嗅探：解决部分客户端直接使用 IP 发起连接导致无法命中域名规则的问题
sniffer:
  enable: true
  force-dns-mapping: true
  parse-pure-ip: true
  override-destination: true
  sniff:
    HTTP:
      ports: [80, 8080-8880]
      override-destination: true
    TLS:
      ports: [443, 8443]
    QUIC:
      ports: [443, 8443]
  skip-domain:
    - "Mijia Cloud"
    - "+.apple.com"

# 标准化 DNS 分流策略（Fake-IP 模式）
dns:
  enable: true
  ipv6: false
  enhanced-mode: fake-ip
  fake-ip-range: 198.18.0.1/16
  fake-ip-filter:
    - "*.lan"
    - "*.local"
    - "+.msftconnecttest.com"
    - "+.msftncsi.com"
    - "localhost.ptlogin2.qq.com"
    - "time.*.com"
    - "ntp.*.com"
    - "+.pool.ntp.org"
  default-nameserver:
    - 223.5.5.5
    - 119.29.29.29
  nameserver:
    - https://dns.alidns.com/dns-query
    - https://doh.pub/dns-query
  proxy-server-nameserver:
    - https://dns.alidns.com/dns-query
```

配置解析要点：
- `sniffer`（流量嗅探）对于开启 TUN 模式尤为关键。某些应用程序会先通过本地缓存获取目标 IP，再直接向该 IP 发起 TLS 连接。如果没有嗅探，内核只能看到一个纯 IP，无法匹配 `DOMAIN-SUFFIX` 规则；开启 `TLS` 与 `QUIC` 端口嗅探后，内核会读取 TLS ClientHello 中的 SNI 域名，从而准确执行域名分流。
- `fake-ip-filter` 中保留微软网络连接检测域名（`msftconnecttest.com`）与 NTP 时间同步域名，可以避免 Windows 状态栏误报“无 Internet 访问权限”以及系统时钟同步受阻。
- `ipv6: false` 在国内多数家庭宽带环境下能显著减少因双栈探测超时带来的网页首屏卡顿；若你的本地网络与所选机场节点均明确支持原生 IPv6 访问，再按需改为 `true`。

### 4.3 实用 Script 模板：过滤无效提示节点并增设 AI 专用分组

若希望在所有订阅中自动过滤掉机场面板附带的说明性节点，并自动抽取日本、新加坡、美国节点组成独立的「AI 服务」策略组，可在「全局扩展脚本（Script）」中使用以下 JavaScript 逻辑：

```javascript
function main(config) {
  if (!config.proxies || !Array.isArray(config.proxies)) {
    return config;
  }

  // 1. 过滤非真实代理的提示性节点
  const excludeRegex = /(剩余流量|距离下次重置|套餐到期|官网|网址|故障|维护|群组)/i;
  const validProxies = config.proxies.filter(
    (p) => p && p.name && !excludeRegex.test(p.name)
  );
  config.proxies = validProxies;

  const allNames = validProxies.map((p) => p.name);
  if (allNames.length === 0) return config;

  // 2. 提取适合海外 AI 服务（避开常见受限地区）的节点
  const aiRegex = /(日本|JP|Japan|新加坡|SG|Singapore|美国|US|United States|韩国|KR)/i;
  const aiProxies = allNames.filter((name) => aiRegex.test(name));

  if (!Array.isArray(config["proxy-groups"])) {
    config["proxy-groups"] = [];
  }

  // 3. 若原有策略组不存在 AI 分组，则注入一个可手动切换的 AI 策略组
  const hasAiGroup = config["proxy-groups"].some((g) => /AI|OpenAI|GPT/i.test(g.name));
  if (!hasAiGroup && aiProxies.length > 0) {
    config["proxy-groups"].unshift({
      name: "AI 专用节点",
      type: "select",
      proxies: aiProxies,
    });

    // 同步注入常见 AI 域名规则至规则列表顶部
    if (!Array.isArray(config.rules)) {
      config.rules = [];
    }
    const aiRules = [
      "DOMAIN-SUFFIX,openai.com,AI 专用节点",
      "DOMAIN-SUFFIX,chatgpt.com,AI 专用节点",
      "DOMAIN-SUFFIX,oaistatic.com,AI 专用节点",
      "DOMAIN-SUFFIX,oaiusercontent.com,AI 专用节点",
      "DOMAIN-SUFFIX,anthropic.com,AI 专用节点",
      "DOMAIN-SUFFIX,claude.ai,AI 专用节点",
      "DOMAIN-SUFFIX,gemini.google.com,AI 专用节点",
    ];
    config.rules = [...aiRules, ...config.rules];
  }

  return config;
}
```

使用脚本时，点击右上角保存后，建议点击脚本条目旁的「测试/应用」按钮观察控制台输出，确认无语法报错且策略组成功渲染，再回到「代理」页面验证新分组是否生效。

---

## 五、主流机场品牌与 Clash Verge Rev 适配与选购核算

客户端只是流量调度的本地引擎，实际连接的稳定性、协议兼容性与长期使用成本取决于后端机场的线路质量与计费规则。以下结合本站已核对的 12 个品牌公开信息，梳理在 Clash Verge Rev 下的适配重点与套餐选择模型。

### 5.1 重点主推与主流兼容品牌核查矩阵

在桌面端使用 Clash Verge Rev，不同品牌在协议栈、线路类型与倍率透明度上存在明显差异：

| 品牌名称 | 线路架构（已核对） | 公开支持协议 | 倍率标注规则 | 同时在线设备策略 | 适用场景与搭配建议 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **边缘节点 (EdgeNova)**（全站唯一重点主推） | 全线 IPLC 专线 | V2Ray / Trojan / Shadowsocks | 全节点统一 1.0x 倍率 | 不限同时在线设备数（第三方参考） | 兼顾高频主力与低频备用；月付 ¥22 起（参考 8 折码 `xk808` 折后 ¥17.6，含 120 GB/月），另提供限时年付 ¥89 与 200 GB 一次性不限时流量包 |
| **极连云 (JiLianYun)** | 全 IPLC 专线 + 多站 BGP 中转 | V2Ray / Trojan / Shadowsocks | 1.0x 倍率（第三方参考标注） | 不限同时使用客户端数量（第三方参考） | 常规桌面与移动端多设备同时挂机，原生兼容 Clash Verge Rev 标准 Mihomo 内核 |
| **光年梯 (Lightyear)** | 全程 IPLC 物理专线 + 可选独享专线 | VLESS / Trojan / Hysteria2 | 1.0x 倍率（第三方参考） | 不限同时在线客户端数量（第三方参考） | 支持 VLESS 与 Hysteria2 现代协议，导入 Clash Verge Rev 时建议确认 User-Agent 识别为 Mihomo |
| **速界 (SpeedWorld)** | IEPL 企业级专线 | V2Ray / Trojan | 以官网实时节点标注为准 | 不限同时在线设备数（含路由器与主机） | 适合同时运行桌面客户端与软路由分流的家庭或工作室环境 |
| **快狸 (KuaiLi)** | BGP 三网优化中转 + 专线备份 | V2Ray / Shadowsocks | 以官网节点实时标注为准 | 不限同时在线设备数（第三方参考） | 适合跨运营商宽带环境下的常规订阅导入 |
| **可信云 / 云界线 / 大佬云 / 环球梯 / 闪电鼠 / 榴莲云 / 神行加速** | IEPL 专线或 BGP+IEPL 组合专线 | Shadowsocks / Trojan（可信云另含 VLESS） | 均以官网实时节点标注为准 | 多为全平台或家庭多终端支持（具体以官网条款为准） | 建议先查看官网面板是否直接提供 Clash/Mihomo 专用订阅入口，再按实际需求短周期验证 |

### 5.2 真实流量成本与倍率核算公式

在 Clash Verge Rev 左侧「连接（Connections）」与「代理」面板中看到的上传与下载统计，是本地机器发生的真实字节数（1.0 倍计数）。而机场后端扣减账户配额时，会乘以节点名称中标注的倍率系数。如果忽视倍率规则，账面单价看似便宜的套餐实际成本可能成倍上升。

真实有效单价核算公式如下：

`实际有效每 GB 成本 = 套餐实付金额 / (套餐标称流量 ÷ 常用节点平均倍率)`

以本站唯一重点主推品牌**边缘节点 (EdgeNova)** 的极界·标准套餐为例进行透明测算：
- 标称月付 ¥22，标称流量 120 GB/月，由于其全节点统一执行 **1.0x 倍率**，实际可用流量即为完整的 120 GB。
- 按标价计算：`22 / 120 ≈ ¥0.183 / GB`；若在结算时成功应用参考 8 折优惠码 `xk808`（折后 ¥17.6），实际单价为 `17.6 / 120 ≈ ¥0.147 / GB`。
- 若你是低频查阅文档、仅在必要时开启代理的用户，每月实际消耗不足 20 GB，则选择月付往往会出现大量剩余过期浪费。此时对比一次性不限时流量包（如边缘节点提供的 200 GB 一次性包，用完为止），只要 6 到 10 个月内的总开销低于同周期连续包月支出，一次性包就具备显著的经济优势。

相反，如果某家机场的普通节点为 1x，但高峰期稳定的专线节点标注为 `2.0x` 或 `3.0x`，则 100 GB 标称套餐在全程使用 2.0x 节点时，有效额度实际只有 50 GB，核算真实成本时必须将标称流量除以 2。

### 5.3 访问海外 AI 服务的节点选择与分流注意

无论是使用 Clash Verge Rev 搭配**边缘节点 (EdgeNova)** 还是其他品牌，若日常核心需求包含访问海外大语言模型网页版或 API（如 ChatGPT、Claude、Gemini），切勿长期将策略组停留在香港节点。由于多数主流 AI 厂商对香港 IP 段实施区域限制，即便节点本身延迟很低、带宽充足，浏览器也会直接返回 `Access Denied` 或地区不可用提示。

正确配置方式是在 Clash Verge Rev 的节点列表中，专门为 AI 规则组指定**日本、新加坡或美国**节点，并配合上文第 4.3 节中的脚本，将 AI 相关域名与普通海外网页浏览隔离开来——日常视频或常规网页继续由自动测速组或香港/台湾节点承载，AI 请求精准路由至日本或美国节点。

---

## 六、高频功能精解：连接监控、测速逻辑与规则调试

遇到“某个网页打不开”或“发现后台某个程序在偷跑大量机场流量”时，Clash Verge Rev 提供的诊断面板是定位问题的第一现场。

### 6.1 正确理解延迟测速（URL-Test）的真实含义

点击 Clash Verge Rev 节点列表右上角的闪电图标或单个节点旁的延迟数值，软件会向配置好的测速 URL（默认为 `http://www.gstatic.com/generate_204` 或 `cp.cloudflare.com`）发起一次 HTTP HEAD/GET 请求并记录往返耗时。

这里必须建立两个重要认知：
1. **延迟数值不等于带宽吞吐能力**：测速反映的是完成一次握手并收到 `204 No Content` 响应的时间。一个显示较低毫秒数的节点，在晚高峰期仍可能存在带宽拥塞；而地理位置较远的美国节点本身物理光缆往返耗时较长，但面对单线程大文件下载或 AI 接口响应可能非常稳定。
2. **禁止高频连续批量测速**：每次点击全节点测速，客户端都会并发向所有节点发起几十甚至上百次握手请求。短时间内反复点击全量测速，不仅容易让本地网络端口瞬间占满，部分机场的安全策略也会将其识别为异常并发扫描而临时限制当前 IP 连接。建议仅对当前常用地区的十几个候选节点做点对点复测。

### 6.2 利用「连接（Connections）」面板追踪流量去向

「连接」页面实时列出了当前所有经过 Mihomo 内核的活跃 TCP/UDP 会话与已关闭会话，是排查故障的显微镜：
- **查进程偷跑**：如果发现机场流量莫名快速减少，在「连接」页面点击按「下载量」或「上传量」降序排列，查看「进程（Process）」与「规则（Rule）」两列。常见元凶包括后台自动更新的云盘同步客户端、系统级 P2P 下载工具、或者被错误命中了代理规则的国内大流量视频软件。一旦定位到具体进程名称或域名，即可在全局覆写中为其添加 `PROCESS-NAME,xxx.exe,DIRECT` 或 `DOMAIN-SUFFIX,xxx.com,DIRECT` 规则。
- **查分流是否生效**：当访问某个海外站点失败时，在「连接」页面的搜索框输入该网站主域名，查看它究竟命中了哪一条 `Rule` 以及走了哪个 `Chains`（出口节点）。如果显示走的是 `DIRECT`，说明订阅规则缺少该域名，需要补充规则；如果显示走了预期节点但出现大量短连接反复重连，则说明该节点当前不可用或远端目标站点屏蔽了该节点 IP。

### 6.3 桌面端常见疑难故障速查表

| 故障现象 | 高概率根因 | 精准排查与修复动作 |
| :--- | :--- | :--- |
| **开启 TUN 后软件内完全无连接，状态栏显示红叉** | 服务模式未真正运行，或被杀毒软件拦截 `wintun.dll` | 打开「设置 -> 服务模式」尝试卸载后重装；在 Windows Defender、火绒或 360 中将 Clash Verge Rev 安装目录及数据目录加入信任区排除列表 |
| **软件打开后窗口全白或提示脚本错误** | Windows 缺失 WebView2 运行时，或系统 GPU 渲染驱动异常 | 安装微软官方 WebView2 Runtime；若仍白屏，在快捷方式或命令行启动参数尝试禁用硬件加速 |
| **浏览器访问提示 `ERR_PROXY_CONNECTION_FAILED`** | 代理端口被其他软件占用，或系统代理指向了旧客户端残留端口 | 打开「设置 -> 混合端口（Mixed Port）」，检查当前端口（如 `7897`）是否与旧工具冲突，修改为未占用端口（如 `17897`）并重启系统代理开关 |
| **命令行 `git` / `curl` / `pip` 报错超时，但浏览器正常** | 仅开启了「系统代理」，终端默认不读取 WinINET 系统代理 | 方案一：开启服务模式并启用「TUN 模式」；方案二：在 Clash Verge Rev 托盘菜单点击「复制环境变量」，在当前终端窗口粘贴执行 `set http_proxy=...` |
| **所有节点延迟均显示 Timeout（超时）** | 本地系统时间偏差过大，导致 TLS/VMess 鉴权失败 | 核对电脑右下角系统时间与标准北京时间的误差（需控制在 60 秒以内），进入系统时间设置执行「立即同步」NTP 服务器 |
| **Docker Desktop 或 WSL2 内网无法联网** | Windows Hyper-V 虚拟交换机与 TUN 默认路由存在冲突 | 在 Clash Verge Rev 设置中开启「绕过私有网络」，确保 `172.16.0.0/12` 网段不被劫持；WSL2 建议在 `.wslconfig` 中启用 `networkingMode=mirrored` 镜像网络模式 |

---

## 七、策略组算法、规则集格式与跨平台专项调优

理解 Clash Verge Rev 界面背后的内核调度机制，能够避免在复杂网络环境下踩坑。这部分将深入拆解策略组选路逻辑、规则集存储格式以及 macOS、Linux 平台上的特定工程细节。

### 7.1 四种策略组类型对业务风控的实际影响

在「代理」页面中，机场订阅通常会下发多种不同类型的策略组。不同调度算法在延迟敏感度、会话保持能力与流量消耗上截然不同：

1. **手动选择（`select`）**：完全由用户点击指定出口节点，除非手动切换或该节点在配置文件中被移除，否则不会自动变更出口 IP。这是访问银行系统、支付网关、海外电商后台以及 ChatGPT、Claude 等对 IP 稳定性极其敏感的账号服务时的唯一安全选择。
2. **自动测速（`url-test`）**：内核按照配置好的 `interval`（通常为 300 秒）向组内所有节点并发探测 `url`，并自动切换至当前响应最快且与原节点耗时差值超过 `tolerance`（容差，通常为 50 到 150 毫秒）的节点。适合常规网页浏览或流媒体播放，但如果将容差设得过小（例如 10 毫秒），晚高峰期极易导致出口 IP 在多个节点之间频繁横跳，从而触发目标网站的验证码或账号风控。
3. **故障转移（`fallback`）**：按配置文件中节点排列的先后顺序，固定使用排在第一位的节点，仅当该节点连续测速超时失联时，才自动顺延切换至第二个备用节点。相比 `url-test`，故障转移既保证了出口 IP 的相对固定，又具备断线自动接管能力，非常适合需要长连接稳定性的远程桌面（RDP / SSH）或语音会议场景。
4. **负载均衡（`load-balance`）**：将并发请求分散到组内多个节点上。其内部包含两种散列策略：`round-robin`（轮询）会让同一网页的 CSS、图片、API 接口请求分别从不同国家的 IP 发出，极易被登录态校验机制判定为会话劫持而强制注销；`consistent-hashing`（一致性哈希）则会保证发往同一目标主机的请求固定走同一个节点，在多节点聚合下载或高并发爬虫场景下更为稳妥，但普通日常上网仍不建议对全局开启负载均衡。

### 7.2 规则集格式演进：GeoSite、Rule-Provider 与 MRS 二进制规则

早期 Clash 配置文件往往将数千条国内域名和 IP 段直接硬编码写在 `rules:` 字段下，导致单个订阅文件体积膨胀到数兆字节，每次启动或切换配置都要耗费数秒钟构建正则匹配树。Clash Verge Rev 所搭载的 Mihomo 内核引入了更高效的规则分发与存储机制：

- **GeoData 数据库（`geosite.dat` 与 `geoip.dat`）**：在「设置 -> Clash 设置 -> GeoData 更新」中，可以定期更新内置的地理数据库。相比老旧的 `Country.mmdb`，新版 `geosite.dat` 将海量的域名列表编译为紧凑的二进制数据结构，支持直接在规则中书写 `GEOSITE,cn,DIRECT` 或 `GEOSITE,openai,AI 专用节点`，大幅精简了配置文件体积。
- **MRS 二进制规则集（`format: mrs`）**：Mihomo 内核专为高性能匹配设计的规则格式。传统 `yaml` 或 `text` 格式的外部 `rule-providers`（规则集）在加载时需要在内存中解析字符串并建立前缀树，当引入数万条广告拦截或全量国内域名规则时，内存占用可能飙升百兆以上。而 `.mrs` 格式在编译阶段就已生成序列化数据结构，加载速度提升数倍且内存开销极低。在编写自定义 Merge 覆写引用第三方规则集时，优先选用提供 `.mrs` 后缀的规则源，能显著保持 Clash Verge Rev 的轻量化优势。
- **规则匹配优先级（First Match Wins）**：内核处理流量时严格遵循自上而下的匹配顺序，一旦命中某条规则便立即停止向下检索并执行对应动作。如果发现某条自定义规则明明写入了文件却没有生效，大概率是因为机场原配置顶部已经存在一条覆盖范围更广的规则（例如提前命中了 `GEOIP,CN,DIRECT` 或某条包含通配符的泛域名规则），此时应当在 Script 脚本中使用 `unshift` 将自定义规则插入到 `config.rules` 数组的最顶端，或使用 `PREPEND` 关键字声明前置规则。

### 7.3 多订阅聚合与老旧客户端平滑迁移

许多高频跨境办公用户习惯同时持有两家机场的订阅——例如以**边缘节点 (EdgeNova)** 作为全线 IPLC 1.0x 倍率的主力线路（搭配月付或限时年付），再辅以另一家品牌的按量不限时流量包作为极端网络波动时的应急热备。如果在 Clash Verge Rev 中分别导入两份订阅，每次切换品牌都需要去「订阅」页点击激活，且原有的自定义规则需要两边同步。

利用 Mihomo 内核原生的 `proxy-providers`（代理集合）功能，可以在本地创建一个“聚合配置”来同时拉取多家机场的节点：

```yaml
mixed-port: 7897
allow-lan: false
mode: rule
log-level: info

proxy-providers:
  EdgeNova_Main:
    type: http
    url: "https://你的边缘节点订阅链接"
    interval: 43200
    path: ./providers/edgenova.yaml
    health-check:
      enable: true
      url: https://cp.cloudflare.com/generate_204
      interval: 300
  Backup_Pool:
    type: http
    url: "https://你的备用机场订阅链接"
    interval: 86400
    path: ./providers/backup.yaml
    health-check:
      enable: true
      url: https://cp.cloudflare.com/generate_204
      interval: 600

proxy-groups:
  - name: "主力节点"
    type: select
    use:
      - EdgeNova_Main
  - name: "备用应急"
    type: select
    use:
      - Backup_Pool
  - name: "全局默认出口"
    type: fallback
    proxies:
      - "主力节点"
      - "备用应急"
    url: https://cp.cloudflare.com/generate_204
    interval: 300
```

上述架构实现了真正的“无缝热备”：日常所有代理流量走「主力节点」，一旦主力订阅中选定的当前节点出现临时抖动或维护，「全局默认出口」会在检测到故障后自动切入「备用应急」分组，而无需人工干预。对于从 Clash for Windows 迁移过来的用户，只需在 CFW 数据目录中找到 `profiles` 文件夹下的 `.yml` 文件，提取其中的订阅链接与自定义的 `rules` 段落，按照 Merge/Script 规范重新组织即可，切忌直接把老旧 CFW 的整个 `config.yaml` 硬塞进 Clash Verge Rev 覆盖核心默认设置，以免遗漏 Mihomo 的新特性参数。

### 7.4 macOS 与 Linux 桌面环境专项适配细节

虽然 Clash Verge Rev 保持了三端一致的界面交互，但底层操作系统网络栈的差异使得 macOS 与 Linux 用户需要注意额外的环境细节：

- **macOS 休眠唤醒断流与 Helper 授权**：macOS 合盖休眠再唤醒时，网卡状态会经历重新协商过程，极少数情况下系统代理开关仍显示开启，但本地端口监听或 `utun` 虚拟网卡路由未能及时重建。可在「设置 -> 杂项设置」中检查是否开启了合理的系统代理保活，或在唤醒后发现无法联网时通过菜单栏图标快速开关一次 TUN 或系统代理。另外，macOS 开启 TUN 模式时首次会弹窗请求输入开机密码安装特权助手（Privileged Helper），这是系统写入 `pf` 防火墙与路由表的必要机制；如果遇到授权弹窗反复出现或无法安装服务，可前往「系统设置 -> 通用 -> 登录项与扩展」确认 Clash Verge 的后台允许权限未被拦截。
- **macOS 与终端及 Xcode 开发环境共存**：部分 macOS 开发者同时启用了苹果自带的 iCloud 专用代理（Private Relay）。该功能与本地代理客户端存在天然冲突，可能导致 Safari 无法打开网页或反复提示网络异常，使用 Clash Verge Rev 期间建议在系统网络设置中关闭对应 Wi-Fi 下的「限制 IP 地址跟踪」以及 iCloud 专用代理。同时，由于 `git`、`Homebrew`、`npm` 等工具默认读取终端环境变量，可在 `~/.zshrc` 中封装快捷函数（如 `proxy_on` 与 `proxy_off`），按需向当前 Shell 会话注入 `http_proxy=http://127.0.0.1:7897` 与 `all_proxy=socks5://127.0.0.1:7897`，在无需开启全局 TUN 的前提下实现开发工具按需走代理。
- **Linux 发行版托盘图标与权限控制**：在 Ubuntu（GNOME 桌面）上运行 AppImage 或 Deb 包时，系统默认移除了对传统系统托盘图标的支持，关闭主窗口后软件可能转入后台却找不到入口。需要安装 GNOME 官方扩展 `AppIndicator and KStatusNotifierItem Support` 才能正常显示右上角托盘菜单。此外，Linux 下若以 `AppImage` 格式运行且不愿安装全局 systemd 服务，也可以通过 `setcap cap_net_admin,cap_net_bind_service=+eip` 为内核二进制文件赋予网卡管理能力（Capability），从而以普通用户身份安全拉起 TUN 虚拟接口。

### 7.5 局域网共享安全、端口暴露防护与订阅密钥保护

许多用户会在公司公共 Wi-Fi、校园网或咖啡厅无线网络下使用 Clash Verge Rev。如果此时盲目打开「设置 -> 允许局域网连接（Allow LAN）」，任何处于同一局域网下的其他设备只要扫描到你电脑的局域网 IP 和 `7897` 混合端口，就能直接把你的电脑当作跳板代理，不仅会白白消耗你的机场流量配额（例如 120 GB 月付或 200 GB 一次性包），还可能让他人产生的异常访问记录关联到你的订阅账号上。

因此在公共网络环境下，应当遵循以下安全基线：
1. **默认关闭局域网共享**：仅在家庭受信任内网中需要让手机、游戏机（如 Switch / PS5）或电视盒子临时借用电脑代理时，才开启「允许局域网连接」，使用完毕后及时关闭。
2. **为代理端口设置本地认证**：如果确实需要长期开启局域网共享，建议在全局 Merge 覆写中配置 `authentication` 字段（格式为 `"用户名:密码"`），强制所有连入代理端口的局域网设备提供鉴权凭据，彻底堵住未授权蹭网漏洞。
3. **保护外部控制端口（External Controller）**：Clash Verge Rev 默认将 RESTful API 控制端口绑定在 `127.0.0.1:9097` 且配合随机生成的 `secret` 密钥。切勿为了图方便在手动配置中将其改成 `0.0.0.0:9097` 且清空 `secret`，否则同局域网内的任意主机均可调用 API 读取你的全部订阅节点明文信息甚至篡改路由规则。
4. **严禁直接分享完整订阅 URL 与导出包**：机场订阅链接末尾通常包含唯一的鉴权 Token（等价于账号密码）。在向他人截图求助或分享配置故障时，务必对订阅链接、`secret` 字段以及节点服务器地址做脱敏打码；若不慎泄露，应立即登录机场官网面板执行「重置订阅链接」，使旧链接即刻作废，然后再将新链接重新导入 Clash Verge Rev。

### 7.6 内核日志（Logs）阅读与规则命中调试实战

当某个网站、桌面软件或游戏客户端在 Clash Verge Rev 开启后依然无法正常联网时，盲目反复开关系统代理或重启电脑往往无法定位症结。打开左侧导航栏的 **「日志（Logs）」** 页面，并将右上角的日志级别从默认的 `info` 临时切换为 **`debug`**，随后重新触发一次失败的网络请求，观察日志流中的关键词即可快速锁定原因：

- **识别 DNS 解析阻塞**：如果在日志中看到 `DNS query` 耗时过长或频繁出现 `resolve failed`、`i/o timeout`，说明配置的国内上游 DNS 或远端 DoH 在当前网络下不可达。此时应检查全局 Merge 中的 `default-nameserver` 是否填入了可用的纯 IP 国内公共 DNS（如 `223.5.5.5`、`119.29.29.29`），以及 `proxy-server-nameserver` 是否正确避开了死锁。
- **核对规则命中链路**：每一条经过内核的正常转发请求在日志中都会清晰打印出 `[TCP] 127.0.0.1:xxxx --> example.com:443 match DomainSuffix(example.com) using 策略组[节点名称]`。如果你期望某个国内软件走 `DIRECT`（直连），但日志末尾却显示 `match Match() using ...`（落入了末尾兜底代理规则），说明订阅自带的规则集漏掉了该软件的域名或进程名。只需把日志里打印出的目标域名或进程名复制下来，通过 Merge 覆写或 Script 脚本在 `rules` 顶部追加一条 `DOMAIN-SUFFIX,目标域名,DIRECT` 或 `PROCESS-NAME,进程名,DIRECT` 即可立竿见影地修正分流。
- **排查 TLS 与握手超时**：如果日志持续输出 `dial 节点名 error: context deadline exceeded` 或 `tls: handshake failure`，则表明本地配置规则已经生效，真正受阻的是客户端与机场节点之间的物理通信。此时应重点核对本机系统时钟误差是否在 60 秒以内，同时切换同机场的其他地区节点对比验证。调试完毕后，记得将日志级别调回 `info` 或 `warning`，避免在硬盘上持续写入过多调试文本影响性能。

### 7.7 WebDAV 配置漫游与多设备环境同步

对于同时拥有家用台式机、公司办公本以及多系统双启动环境的重度用户而言，在每一台新电脑上重新编写一遍 Merge 覆写配置、Script 过滤脚本和软件快捷键设置既繁琐又容易遗漏。Clash Verge Rev 在「设置 -> 备份设置」中原生集成了 **WebDAV 云端同步** 与 **本地导入导出** 功能：

1. **WebDAV 增量同步**：支持填入坚果云、Nextcloud 或自建 NAS 的 WebDAV 服务器地址、账号与专属应用密码。配置完成后点击「上传备份」，软件会将当前核心设置、全局扩展配置（Merge）、全局扩展脚本（Script）以及订阅 URL 清单打包为加密归档上传至云端。在另一台电脑安装好 Clash Verge Rev 并填入相同的 WebDAV 凭据点击「恢复备份」，即可在几秒钟内完整复刻同一套分流策略。
2. **安全脱敏提醒**：由于完整备份压缩包内包含你的机场订阅链接，若使用第三方公有云网盘提供 WebDAV 服务，务必为该网盘账号启用独立强密码与两步验证；在公司公用电脑上测试完成后，切记不要留下包含个人订阅的备份文件。

---

## 八、多端协同与长期维护建议

桌面端配置完成后，许多用户还需要同步在手机（iOS / Android）或第二台办公笔记本上使用同一份机场账号。此时需要关注机场的**同时在线设备数限制**。部分按设备数计费的品牌在超出上限后会强制踢出早期连接或直接封禁订阅拉取；而如**边缘节点 (EdgeNova)**、**极连云**、**光年梯**、**速界**、**快狸**等品牌均标注支持不限同时在线设备数（以各自官网实时条款为准），适合桌面端挂机与移动端出门切换并行使用。

在日常维护层面，养成三个习惯能大幅降低后续折腾成本：
1. **定期导出配置备份**：在「设置 -> 备份设置」中使用 WebDAV 同步或手动导出本地配置文件（包含你的 Merge 与 Script 覆写），重装系统或更换电脑时可在两分钟内恢复完全一致的分流环境。
2. **保留直连应急通道**：如果订阅即将到期或遇到机场面板域名更换，务必先关闭系统代理与 TUN 模式，确认本地宽带处于纯直连状态后再去访问机场新发布页或联系官网工单系统。
3. **理性对待商业主推与客观核对**：选购新套餐前，先通过月付小额周期或一次性流量包验证本地运营商晚高峰的实际可用性，切勿一次性盲目投入数年长周期，并始终以机场官网面板实时公布的节点清单、倍率与服务条款为准。
