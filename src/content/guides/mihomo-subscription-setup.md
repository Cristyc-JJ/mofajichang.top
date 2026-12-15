---
title: "Mihomo 机场订阅教程：内核配置架构、Proxy-Providers 热加载与多平台部署实战"
description: "深入解析 Mihomo（原 Clash.Meta）代理内核的完整配置体系。涵盖 YAML 核心字段拆解、原生订阅与机场转换差异、Proxy-Providers 动态拉取、Fake-IP 防泄露 DNS 架构、MetaCubeXD 面板操作及 Linux、Docker 与软路由部署。"
category: "机场使用"
updatedAt: "2026-12-15"
readingTime: "24 分钟"
faqs:
  - q: "Mihomo 和 Clash.Meta、Clash Verge Rev 之间是什么关系？"
    a: "Mihomo 是原 Clash.Meta 开源内核的现用正式名称，它是一个纯粹的命令行代理核心程序（无图形界面），负责底层协议解析、DNS 分流、规则匹配与 TUN 虚拟网卡转发。而 Clash Verge Rev、FlClash、Clash Nyanpasu 等属于图形界面壳程序（GUI），它们在后台调用 Mihomo 内核执行实际的网络转发任务。"
  - q: "机场只提供了旧版 Clash 订阅或 Base64 节点链接，如何让纯 Mihomo 内核直接加载？"
    a: "如果直接部署纯 Mihomo 二进制或 Docker 服务，无法像图形客户端那样自动转换 Base64 链接。需要在订阅拉取时先确认机场面板是否支持通过请求参数（如添加 flag=clash.meta 或使用特定 User-Agent）直接输出 YAML；若机场仅提供通用节点串，则可借助本地或自建的 Sub-Store 进行格式转换，将其输出为包含 proxies 字段的规范 YAML 后再交给 Mihomo 的 proxy-providers 挂载。"
  - q: "纯 Mihomo 部署在 Linux 服务器或软路由上，没有桌面端界面怎么切换节点？"
    a: "通过在 config.yaml 中启用 external-controller（例如绑定 127.0.0.1:9090 或内网地址）并设置 secret 密钥，即可使用浏览器访问配套的 Web 控制面板（如 MetaCubeXD 或 Yacd-Meta），在网页端实时切换策略组节点、触发测速、查看活跃连接以及手动更新外部订阅集合。"
  - q: "为什么 Mihomo 配置文件里已经写了国内直连规则，某些软件依然走代理或出现 DNS 污染？"
    a: "常见原因在于 DNS 解析顺序与域名嗅探未对齐。当本地客户端未开启 sniffer 域名嗅探时，通过 TUN 进来的纯 IP 连接无法匹配 DOMAIN-SUFFIX 规则；或者 dns.nameserver 中混入了海外公共 DNS 导致国内域名被解析出海外 CDN IP。正确做法是开启 TLS/HTTP/QUIC 嗅探，并使用 nameserver-policy 将国内域名精确指派给国内 DoH/DoT 上游，海外域名交由代理链路解析。"
---

在开源代理生态中，**Mihomo**（前身为 Clash.Meta）已经成为事实上的跨平台核心引擎标准。无论是桌面端常见的 Clash Verge Rev、FlClash，还是 Android 端的 Clash Meta for Android，抑或是运行在 OpenWrt 软路由、NAS Docker 容器和 Linux 无头服务器上的后台守护进程，底层驱动网络分流的都是同一套 Mihomo 内核逻辑。

直接面向图形界面操作时，软件壳往往帮用户屏蔽了大量底层细节；但一旦进入软路由旁路由部署、Linux 长期挂机、或者需要脱离特定桌面壳独立维护一份“十年不过时”的标准化配置时，就必须直接掌握 Mihomo 原生配置文件的组织方式、订阅拉取机制（`proxy-providers`）以及安全加固规范。

---

## 一、Mihomo 内核生态与运行形态全景

在动手导入机场订阅之前，先厘清 Mihomo 在不同硬件与操作系统上的运行形态，有助于选择最省心的部署方式。

### 1.1 纯内核运行与 GUI 壳程序的职责边界

Mihomo 本身是一个用 Go 语言编写的单文件可执行程序（Windows 下为 `mihomo.exe`，Linux/macOS 下为 `mihomo` 二进制）。它启动时只做一件事：读取指定目录（通常是 `-d /etc/mihomo`）下的 `config.yaml` 与地理数据库文件，随后在后台打开本地监听端口（HTTP/SOCKS5 混合端口或 TUN 虚拟网卡）与 RESTful 控制接口。

| 部署形态 | 典型载体 | 适用人群与场景 | 订阅更新与维护方式 |
| :--- | :--- | :--- | :--- |
| **桌面 GUI 套壳** | Clash Verge Rev、FlClash、Clash Nyanpasu | Windows / macOS / Linux 个人日常办公电脑 | 图形界面直接粘贴订阅链接，壳程序负责定时下载与覆写 |
| **Linux 守护进程** | Ubuntu / Debian / CentOS + `systemd` | 家庭网关、Homelab 服务器、开发环境宿主机 | 编写静态 `config.yaml` 配合 `proxy-providers` 自动热更新机场节点 |
| **容器化部署** | Docker / Docker Compose（NAS、群晖、飞牛等） | 家庭影音库刮削、NAS 下载机、局域网透明网关 | 挂载宿主机配置目录，通过 MetaCubeXD Web 页面控制节点切换 |
| **嵌入式软路由** | OpenWrt（Nikki / MihomoTProxy 插件） | 全屋设备无感分流（电视盒子、Switch、智能家居） | 路由器后台插件填写入机场订阅 URL，内核级 TProxy/TUN 透明接管 |

### 1.2 协议支持现状与机场品牌兼容性对照

Mihomo 相比已归档的原版 Clash 内核，最大的进步在于补齐了现代抗审查与高吞吐传输协议栈，包括 **VLESS（含 Vision 流控与 Reality 无证书伪装）**、**Hysteria / Hysteria2**、**TUIC v5**、**Shadowsocks-2022**、**WireGuard** 以及较新的 **AnyTLS**。

结合本站已核对的 12 个品牌公开技术参数，主流机场在 Mihomo 内核下的协议适配情况清晰明确：
- **成熟协议高兼容阵营**：全站唯一重点主推品牌**边缘节点 (EdgeNova)** 全线采用 IPLC 跨境专线，公开支持 `V2Ray`、`Trojan`、`Shadowsocks` 协议，全节点统一 1.0x 倍率且不限同时在线设备数（第三方参考），其提供的标准配置可直接被任意版本的 Mihomo 内核零门槛加载；同理，**极连云**（V2Ray/Trojan/Shadowsocks）、**速界**（V2Ray/Trojan）、**快狸**（V2Ray/Shadowsocks）、**云界线**、**大佬云**、**环球梯**、**闪电鼠**、**榴莲云**、**神行加速**（Shadowsocks/Trojan）均能稳定运行于 Mihomo 标准分支。
- **现代协议扩展阵营**：**光年梯 (Lightyear)** 公开支持 `VLESS`、`Trojan`、`Hysteria2`，**可信云 (Kosing Cloud)** 公开支持 `VLESS`、`Trojan`。在使用这类包含 VLESS 或 Hysteria2 节点的订阅时，务必确保机场面板输出的格式是专门针对 Mihomo/Clash.Meta 优化的 YAML，或者在拉取订阅时携带正确的请求头标识，避免面板误吐出剔除了新协议节点的旧版 Clash 配置。

---

## 二、解剖一份标准 Mihomo `config.yaml` 配置文件

无论是直接把机场下发的配置交给 Mihomo 启动，还是自己编写模块化配置，都必须读懂 `config.yaml` 的七大核心区块。下面逐一拆解每个区块的工程作用与避坑参数。

### 2.1 基础监听与全局运行参数

```yaml
mixed-port: 7890
allow-lan: false
bind-address: "*"
mode: rule
log-level: info
ipv6: false
find-process-mode: strict
unified-delay: true
tcp-concurrent: true
keep-alive-interval: 30
```

关键字段解析：
- **`mixed-port`**：同时支持 HTTP、HTTPS 与 SOCKS5 协议的混合入站端口，无需再分别维护 `port` 与 `socks-port`。
- **`allow-lan`**：默认必须设为 `false`（仅允许本机 `127.0.0.1` 访问）。仅当部署在软路由或 NAS 上需要给局域网其他设备提供代理服务时，才改为 `true` 并在防火墙或 `authentication` 字段做好访问隔离。
- **`unified-delay`**：开启统一延迟计算。开启后会剔除部分协议（如 VMess/Trojan/SS）首次握手建立连接时的额外往返耗时，更真实地反映节点在已建立连接状态下的响应表现。
- **`tcp-concurrent`**：允许内核向目标域名的多个解析 IP 并发发起 TCP 握手，并选用最先连通的通道，能有效缓解双栈或 CDN 多 IP 节点下的首包卡顿。
- **`find-process-mode`**：进程匹配模式。桌面端设为 `strict` 时可识别发起连接的本地进程名，用于针对特定软件做分流或直连；而在路由器透明代理或 Docker 桥接模式下，内核无法直接读取局域网外部设备的进程名，设为 `off` 可减少不必要的系统调用开销。

### 2.2 外部控制面板（External Controller）与安全隔离

纯 Mihomo 没有图形界面，所有运行时操作（切换节点、测速、查看实时连接日志）都通过内嵌的 HTTP RESTful API 完成：

```yaml
external-controller: 127.0.0.1:9090
secret: "PleaseChangeThisToAStrongRandomToken"
external-ui: ui
external-ui-url: "https://github.com/Zephyruso/zashboard/releases/latest/download/dist.zip"
```

安全警示：如果在 NAS 或软路由上部署 Mihomo，需要将 `external-controller` 改为 `0.0.0.0:9090` 以便局域网其他电脑的浏览器访问控制面板。此时**绝对不能省略 `secret` 字段**。一旦在公网暴露端口或处于不可信局域网且未配置高强度 `secret`，外部人员可直接通过 API 读取你所有机场节点的明文域名、端口与密码。

### 2.3 地理数据库与规则格式（GeoData）

```yaml
geodata-mode: true
geo-auto-update: true
geo-update-interval: 24
geox-url:
  geoip: "https://testingcf.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@release/geoip.dat"
  geosite: "https://testingcf.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@release/geosite.dat"
  mmdb: "https://testingcf.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@release/country.mmdb"
```

在无桌面壳的环境中，通过设置 `geo-auto-update: true` 与 `geo-update-interval: 24`（单位为小时），Mihomo 会自动在后台定期拉取最新的 `geoip.dat` 与 `geosite.dat`，避免因国内 IP 段或新上线海外网站域名未收录而导致的分流失效。若宿主机处于完全受限的内网环境，无法访问外部 CDN，则需要预先手动下载上述 `.dat` 文件放入工作目录并关闭自动更新。

### 2.4 域名嗅探（Sniffer）机制

```yaml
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
    - "+.push.apple.com"
```

`sniffer` 是现代透明代理不可或缺的组件。当设备上的某些 App（例如部分即时通讯软件或流媒体客户端）直接向硬编码 IP 发起 HTTPS 连接，或者局域网设备自己缓存了某个已经被污染的 DNS 结果时，Mihomo 收到的数据包目标地址是纯 IP 而不是域名。启用嗅探后，内核会截获 TLS 握手阶段明文传输的 SNI（Server Name Indication）扩展字段，还原出真实目标域名，从而让基于 `DOMAIN-SUFFIX` 或 `GEOSITE` 的分流规则重新精准命中。

注意 `skip-domain` 中应当保留苹果推送域名（`+.push.apple.com`）与米家智能家居控制域名（`Mijia Cloud`），因为这类长连接使用了非标准证书绑定或私有二进制协议，强行覆盖目标地址可能导致手机后台消息推送延迟或智能设备离线。

---

## 三、用 `proxy-providers` 替代直接导入：机场订阅的工程化写法

初学者使用纯 Mihomo 时，最常见的错误操作是直接用 `curl` 把机场订阅链接下载下来保存为 `config.yaml` 然后启动内核。这种做法存在两个致命缺陷：第一，每次机场调整节点端口或增加新线路，你都必须手动重新下载覆盖文件，且你自己在文件里改过的端口、密码、DNS 参数全部都会被覆盖丢失；第二，绝大多数机场下发的完整配置文件偏向“开箱即用”，往往没有针对你的本地设备（比如软路由、Linux 开发机）优化 `tun` 或 `dns` 参数。

Mihomo 原生支持的 **`proxy-providers`（代理提供者）** 机制彻底解决了“节点列表”与“个人策略”的耦合问题。核心思路是：**自己维护一份结构稳定、参数透明的本地主配置 `config.yaml`，仅把机场订阅链接作为数据源挂载到 `proxy-providers` 中定时拉取。**

### 3.1 单机场订阅动态挂载实战模板

以下是一份可直接用于生产环境的 `proxy-providers` 核心片段（以**边缘节点 EdgeNova** 作为主力订阅为例）：

```yaml
proxy-providers:
  EdgeNova:
    type: http
    url: "https://你的机场专用Clash订阅链接"
    interval: 43200
    path: ./proxy_providers/edgenova.yaml
    header:
      User-Agent:
        - "clash.meta/1.18.0"
    health-check:
      enable: true
      url: https://cp.cloudflare.com/generate_204
      interval: 300
      timeout: 5000
      lazy: true
    filter: "^(?!.*(剩余流量|到期时间|官网|重置|故障|群组)).*$"
```

逐行参数深度解析：
1. **`interval: 43200`**：每 12 小时自动向机场后端请求一次最新节点清单并热加载到内存中，无需重启 Mihomo 进程，现有活跃长连接也不会被打断。
2. **`header.User-Agent`**：显式声明 `clash.meta`（或 `mihomo`），确保即使部分机场面板默认下发旧版格式，也能准确识别出当前客户端支持全部 Mihomo 协议并吐出完整节点列表。
3. **`health-check.lazy: true`**：懒惰测速开关。开启后，只有当该订阅分组在过去一段时间内确实承载过流量时，内核才会在后台定期测速；如果某份备用订阅整周都没有被调用，内核会自动暂停它的后台探测，既节省本地带宽与设备电量，也避免对机场节点产生无效连接噪音。
4. **`filter` 正则过滤**：直接利用正则表达式在拉取阶段剔除机场面板常附带的“剩余流量：xxx GB”“套餐到期：2027-xx-xx”等非真实代理的提示条目，防止它们混入 `url-test` 或 `fallback` 分组引起测速报错。

### 3.2 多机场混合编排与区域自动分组

通过 `proxy-providers` 结合策略组的 `use` 和 `filter` 字段，可以把同一份或多家机场订阅中的节点按地理区域自动归类，彻底告别手动维护上百个节点名的繁琐操作：

```yaml
proxy-groups:
  - name: "主力出口"
    type: select
    proxies:
      - "自动选优"
      - "香港专线"
      - "日本专线"
      - "新加坡专线"
      - "美国线路"
      - "故障热备"

  - name: "AI 服务专用"
    type: select
    proxies:
      - "日本专线"
      - "新加坡专线"
      - "美国线路"

  - name: "自动选优"
    type: url-test
    use:
      - EdgeNova
    url: https://cp.cloudflare.com/generate_204
    interval: 300
    tolerance: 80

  - name: "香港专线"
    type: select
    use:
      - EdgeNova
    filter: "(?i)(香港|HK|Hong Kong)"

  - name: "日本专线"
    type: select
    use:
      - EdgeNova
    filter: "(?i)(日本|JP|Japan|Tokyo|Osaka)"

  - name: "新加坡专线"
    type: select
    use:
      - EdgeNova
    filter: "(?i)(新加坡|SG|Singapore)"

  - name: "美国线路"
    type: select
    use:
      - EdgeNova
    filter: "(?i)(美国|US|America|Los Angeles|San Jose)"

  - name: "故障热备"
    type: fallback
    proxies:
      - "新加坡专线"
      - "日本专线"
    url: https://cp.cloudflare.com/generate_204
    interval: 300
```

这种设计兼顾了灵活性与风控隔离：日常网页浏览走「自动选优」或「香港专线」；而「AI 服务专用」策略组通过正则强制屏蔽了香港节点，只允许日本、新加坡、美国节点进入候选池，避免访问 ChatGPT 或 Claude 时频繁触发地区封锁。

### 3.3 面对不支持 YAML 的机场订阅怎么处理

并非所有面板在任何情况下都能直接输出标准的 Mihomo YAML。如果你手头的机场仅提供一条 Base64 编码的通用 V2Ray/SS/Trojan 节点链接，或者需要将多份不同格式的订阅合并为单一入口：
- **方案 A（推荐）：自建或部署 Sub-Store 服务**。Sub-Store 是目前最成熟的订阅管理工具，支持通过 Docker 部署在本地 NAS 或个人服务器上，能够读取任意格式的机场链接（Base64、Clash、Surge、Sing-box），执行节点重命名、正则去重、倍率过滤等清洗动作后，对外输出一个标准的 Mihomo 专用订阅接口供 `proxy-providers` 消费。
- **方案 B：核对面板参数后缀**。部分常见面板（如 SSPanel / V2Board）即使在面板首页只展示了一个通用链接，通常在 URL 末尾拼接 `?flag=clash`、`&target=clash` 或更换特定的 `User-Agent` 后即可直接返回 YAML，可先在机场官网文档或工单系统确认原生参数，再决定是否引入额外转换工具。切勿将自己的私有订阅链接粘贴到来源不明的公网在线转换网站，以免泄露个人账号 Token 与节点资产。

---

## 四、DNS 防泄露架构与规则集（Rule-Providers）高性能配置

代理链路上最隐蔽的问题往往不是节点连不上，而是 **DNS 泄露** 或 **国内域名被解析到海外 CDN 节点**（例如访问国内视频网站却被分配了日本 CDN 节点，导致缓冲极慢且白白消耗机场流量）。

### 4.1 `fake-ip` 与 `redir-host` 模式抉择

Mihomo 内置的 DNS 服务器支持两种增强模式：
- **`fake-ip`（虚拟 IP 映射）**：当本地设备查询任何非直连白名单域名时，Mihomo 不必等待远端代理节点真正完成 DNS 查询，而是立即从 `198.18.0.1/16` 保留网段中分配一个虚拟 IP 返回给应用；待应用向该虚拟 IP 发起实际数据包时，内核再把对应的真实域名直接透传给远端代理节点在海外完成最终解析（Remote DNS Resolution）。优势在于响应极快（零 DNS 查询等待）、彻底杜绝本地 DNS 污染与泄露；缺点是若本地网络环境意外断开或切换网络时，操作系统缓存的 `198.18.x.x` 地址在短时间内可能造成部分应用连接异常，因此必须配合严谨的 `fake-ip-filter` 白名单。
- **`redir-host`**：内核收到 DNS 请求后先真实向上游查询得到真实 IP 再返回给客户端，随后依据域名和 IP 进行匹配分流。优势是系统与网络诊断工具（如 `ping`、`dig`）看到的均为真实公网 IP，兼容性极高，几乎不会与本地特殊软件或游戏反作弊程序冲突；缺点是需要配置防污染的远端加密 DNS，且在并发请求较大时首包解析略慢于 `fake-ip`。

### 4.2 生产级 DNS 分流配置模板

以下是一套兼顾防泄露与国内加速的 `dns` 配置区块，适用于大多数桌面与网关场景：

```yaml
dns:
  enable: true
  listen: 0.0.0.0:1053
  ipv6: false
  enhanced-mode: fake-ip
  fake-ip-range: 198.18.0.1/16
  fake-ip-filter:
    - "*.lan"
    - "*.local"
    - "+.msftconnecttest.com"
    - "+.msftncsi.com"
    - "time.*.com"
    - "ntp.*.com"
    - "+.pool.ntp.org"
    - "localhost.ptlogin2.qq.com"
    - "+.stun.*.*"
    - "+.stun.*.*.*"
  respect-rules: true
  default-nameserver:
    - 223.5.5.5
    - 119.29.29.29
  proxy-server-nameserver:
    - https://dns.alidns.com/dns-query
    - https://doh.pub/dns-query
  nameserver:
    - https://dns.alidns.com/dns-query
    - https://doh.pub/dns-query
  nameserver-policy:
    "geosite:cn,private":
      - https://dns.alidns.com/dns-query
      - https://doh.pub/dns-query
    "geosite:geolocation-!cn":
      - "https://1.1.1.1/dns-query#主力出口"
      - "https://8.8.8.8/dns-query#主力出口"
```

该模板的核心防线在于三个字段的配合：
1. **`proxy-server-nameserver`**：专门用于解析机场节点自身的入口域名（例如专线中转域名），强制走国内加密 DoH，防止“为了连代理节点去解析节点域名，却又试图通过代理去查 DNS”的死锁问题。
2. **`respect-rules: true`**：让 DNS 查询过程本身也遵循路由规则。配合 `nameserver-policy` 中为非中国大陆域名后缀添加的 `#主力出口` 指定标签，海外域名的 DoH 查询流量会直接封装进代理隧道发往 `1.1.1.1` 或 `8.8.8.8`，本地运营商与局域网出口完全看不到你的海外域名解析行为。
3. **`default-nameserver`**：仅用于引导解析上述 `nameserver` 中的 DoH 域名（如 `dns.alidns.com`），只允许填写纯 IP 格式的国内公共 DNS。

### 4.3 使用 MRS 格式 `rule-providers` 精简规则配置

与 `proxy-providers` 同理，规则列表也不应硬编码写死在主配置中，而应通过 `rule-providers` 引用高质量社区维护的 `.mrs` 二进制规则集：

```yaml
rule-providers:
  reject_domain:
    type: http
    behavior: domain
    format: mrs
    url: "https://testingcf.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geosite/category-ads-all.mrs"
    path: ./rules/reject_domain.mrs
    interval: 86400
  ai_domain:
    type: http
    behavior: domain
    format: mrs
    url: "https://testingcf.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geosite/category-ai-!cn.mrs"
    path: ./rules/ai_domain.mrs
    interval: 86400
  cn_domain:
    type: http
    behavior: domain
    format: mrs
    url: "https://testingcf.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geosite/cn.mrs"
    path: ./rules/cn_domain.mrs
    interval: 86400
  cn_ip:
    type: http
    behavior: ipcidr
    format: mrs
    url: "https://testingcf.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geoip/cn.mrs"
    path: ./rules/cn_ip.mrs
    interval: 86400

rules:
  - RULE-SET,reject_domain,REJECT
  - RULE-SET,ai_domain,AI 服务专用
  - RULE-SET,cn_domain,DIRECT
  - GEOIP,LAN,DIRECT,no-resolve
  - RULE-SET,cn_ip,DIRECT
  - MATCH,主力出口
```

规则编写的工程细节：`GEOIP,LAN,DIRECT,no-resolve` 与 `RULE-SET,cn_ip,DIRECT` 中的 `no-resolve` 参数极其关键。当请求目标是一个尚未经过 DNS 解析的域名时，加上 `no-resolve` 意味着只有当请求本身就是纯 IP 时才尝试匹配 IP 规则，从而避免内核为了匹配一条 IP 规则而额外触发一次本地 DNS 查询，消除潜在的 DNS 泄露与延迟损耗。

---

## 五、Linux 守护进程、Docker 与软路由落地实战

掌握了配置文件结构后，将 Mihomo 部署到无头设备或家庭网络核心节点上，能实现比单机桌面客户端更持久稳定的网络环境。

### 5.1 Linux 服务器通过 Systemd 托管 Mihomo

在 Ubuntu、Debian 或 Rocky Linux 上长期运行 Mihomo，步骤如下：
1. 前往 Mihomo 官方 GitHub Releases 下载与 CPU 架构匹配的压缩包（x86_64 选 `linux-amd64`，树莓派/ARM 服务器选 `linux-arm64`；老旧至不支持 AVX 指令集的 x86 CPU 需选择 `linux-amd64-compatible`）。
2. 解压重命名为 `mihomo` 并移动至 `/usr/local/bin/mihomo`，赋予可执行权限（`chmod +x /usr/local/bin/mihomo`）。
3. 创建配置目录 `/etc/mihomo`，将前文编写好的 `config.yaml` 放入该目录，并先在命令行手动执行一次配置文件语法校验：`/usr/local/bin/mihomo -t -d /etc/mihomo`。看到 `configuration file /etc/mihomo/config.yaml test is successful` 提示后再继续。
4. 创建 `/etc/systemd/system/mihomo.service` 服务单元文件：

```ini
[Unit]
Description=Mihomo Daemon, Another Clash Kernel.
After=network.target NetworkManager.service systemd-networkd.service iwd.service

[Service]
Type=simple
LimitNPROC=500
LimitNOFILE=1000000
CapabilityBoundingSet=CAP_NET_ADMIN CAP_NET_RAW CAP_NET_BIND_SERVICE
AmbientCapabilities=CAP_NET_ADMIN CAP_NET_RAW CAP_NET_BIND_SERVICE
Restart=always
ExecStartPre=/usr/bin/sleep 1s
ExecStart=/usr/local/bin/mihomo -d /etc/mihomo
ExecReload=/bin/kill -HUP $MAINPID

[Install]
WantedBy=multi-user.target
```

5. 执行 `systemctl daemon-reload` 与 `systemctl enable --now mihomo` 启动服务，并通过 `journalctl -u mihomo -f` 实时查看运行日志，确认 `proxy-providers` 与 `rule-providers` 均已成功拉取且无报错。

### 5.2 Docker Compose 部署方案（适合 NAS 与 Homelab）

在群晖、威联通或通用 Linux Docker 宿主机上，若仅需向局域网提供 HTTP/SOCKS5 代理端口（不接管宿主机全系统 TUN），使用 `bridge` 网络即可；若要将容器作为局域网透明网关（启用 TUN 模式），则必须使用 `network_mode: host` 并挂载 `/dev/net/tun` 设备以及 `NET_ADMIN` 权限：

```yaml
services:
  mihomo:
    image: metacubex/mihomo:latest
    container_name: mihomo
    restart: unless-stopped
    network_mode: host
    cap_add:
      - NET_ADMIN
    devices:
      - /dev/net/tun:/dev/net/tun
    volumes:
      - ./config:/root/.config/mihomo
      - /etc/timezone:/etc/timezone:ro
      - /etc/localtime:/etc/localtime:ro
```

容器配置中的两个重要细节：务必把宿主机的 `/etc/localtime` 挂载进容器只读，确保容器内时钟与标准时间完全同步（否则 Trojan/VMess/Reality 节点将因时间偏差握手失败）；同时在 `config.yaml` 中将 `external-ui` 指向内网面板目录，启动后在浏览器访问 `http://NAS局域网IP:9090/ui` 即可打开完整的图形控制面板。

### 5.3 软路由（OpenWrt）旁路由透明代理注意事项

在 OpenWrt 上使用基于 Mihomo 内核的插件（如 Nikki / MihomoTProxy）时，若采用旁路由架构（主路由负责拨号与 DHCP，旁路由负责运行 Mihomo）：
1. 在局域网需要科学上网的终端（手机、电脑、游戏机）上手动将网关与 DNS 指向旁路由 IP，或者在主路由 DHCP Option 3 与 Option 6 中统一下发旁路由 IP。
2. 确保旁路由自身不会形成流量回环（旁路由自己的默认网关必须指向主路由，且 Mihomo 的规则中不能把主路由网段转发回自己）。
3. 如果全家所有设备都通过旁路由出口，选购机场时必须重点核算家庭总带宽需求与月度流量消耗，优先选择**全节点统一 1.0x 倍率**且**不限同时在线设备数**的专线机场（例如**边缘节点 EdgeNova** 提供的全线 IPLC 1.0x 倍率套餐，或**极连云**、**速界**等支持多终端与路由器的品牌），避免家人看高清视频误触高倍率节点导致月初即耗尽整月配额。

---

## 六、MetaCubeXD / Zashboard 网页控制台实战操作

启动纯 Mihomo 后，通过浏览器打开配置好的 External UI（推荐使用 **Zashboard** 或 **MetaCubeXD**），首次进入时需在连接设置框填写 API 地址（如 `http://127.0.0.1:9090` 或 `http://192.168.1.2:9090`）与 `config.yaml` 中设置的 `secret` 密钥。

进入面板后，日常高频操作集中在四个标签页：
1. **代理（Proxies）**：查看各个策略组的当前选中节点。页面下方通常会单独列出「代理提供者（Proxy Providers）」卡片，显示当前已拉取的节点总数、机场返回的剩余流量、套餐到期时间以及上次更新时间戳。点击卡片右侧的刷新图标即可立即手动触发一次远程订阅同步。
2. **连接（Connections）**：实时监控所有经过内核的流量会话。如果发现某台局域网设备或某个后台进程出现大量持续上传/下载，可点击会话右侧的关闭按钮强制断开该连接，并依据其显示的规则命中路径补充直连或屏蔽规则。
3. **规则（Rules）**：按顺序展示当前内存中生效的全部规则以及外部 `rule-providers` 的更新状态与规则条目数。当某个规则集显示条目数为 0 时，说明初次下载失败，需要检查拉取 URL 是否被拦截并点击手动刷新。
4. **日志（Logs）**：将日志等级临时调至 `debug` 后，可在网页端实时观察每一条请求的 DNS 解析耗时、域名嗅探结果、命中了哪条规则以及最终交由哪个节点转发。这是排查节点断流、证书校验失败或端口占用最直接的手段。

---

## 七、订阅成本评估与常见故障排查清单

在纯内核环境下长期运行机场订阅，除了技术参数调优，还需结合套餐计费模式与系统级排障逻辑做好日常运维。

### 7.1 按使用强度匹配机场套餐档位

不同的部署形态对应着截然不同的流量消耗曲线：
- **单人开发机 / 终端工具按需代理**：每月流量消耗通常在 20 GB 到 80 GB 之间。选择月付 ¥22 起（参考 8 折码 `xk808` 折后 ¥17.6）的**边缘节点 (EdgeNova)** 极界·标准套餐（120 GB/月，1.0x 倍率）完全足够覆盖日常代码拉取、文档检索与 AI 辅助编程；若月消耗极低，也可考虑其 200 GB 不限时一次性流量包，用完为止不按月过期。
- **家庭旁路由 / 多人共享 / 高频流媒体**：多台手机、电脑与电视同时在线时，建议优先核对机场是否限制同时在线设备数（或路由器是否算作多设备），并计算高倍率节点对流量的折损。尽量选用标明 1.0x 透明倍率或明确支持路由器多端并发的套餐，避免出现“一人下载、全家断网”的尴尬。

### 7.2 纯 Mihomo 内核高频报错速查表

| 报错关键词 / 异常现象 | 核心原因定位 | 标准化排查与修复指令 |
| :--- | :--- | :--- |
| `Parse config error: yaml: line X: did not find expected key` | `config.yaml` 缩进格式错误（混用了 Tab 制表符或冒号后缺空格） | 使用 `mihomo -t -d /etc/mihomo` 校验语法，确保所有层级严格使用两个半角空格缩进，含特殊字符的 URL 务必用双引号包裹 |
| `proxy-provider update error: context deadline exceeded` | 内核启动时尝试拉取机场订阅 URL，但订阅域名被污染或超时 | 检查 `dns.proxy-server-nameserver` 是否配置了有效国内 DoH；或先在本地下载好 YAML 放入 `path` 指定路径让内核先启动，再通过面板刷新 |
| `tun: configure tun interface failed: operation not permitted` | 运行 Mihomo 的系统用户或容器缺少网卡管理权限 | Linux Systemd 检查服务文件中是否包含 `CAP_NET_ADMIN`；Docker 检查是否添加 `cap_add: [NET_ADMIN]` 与 `/dev/net/tun` 设备映射 |
| `dial tcp ... i/o timeout` 或 `tls: handshake failure` | 宿主机系统时间与真实时间偏差超过 60 秒，或节点临时维护 | 执行 `date -u` 核对 UTC 时间，开启 `systemd-timesyncd` 或 `chrony` 校准时钟；若时间准确，切换同机场其他地区节点测试是否为单节点维护 |
| `invalid rule: rule-provider xxx not found` | 规则集初次下载失败导致 `rules` 引用了空集合 | 确认 `geox-url` 与 `rule-providers` 中的 CDN 地址在当前直连网络下可正常下载，必要时在本地通过已连通的代理下载一次并缓存至 `./rules/` 目录 |
| **Web 面板打开空白或一直提示 Unauthorized** | `external-controller` 未放行局域网 IP 或浏览器填写的 `secret` 错误 | 跨设备访问时确认 `external-controller` 为 `0.0.0.0:9090` 且系统防火墙（`ufw`/`firewalld`）已放行 `9090/tcp`；核对 `secret` 字符串无多余空格 |

将 Mihomo 内核、模块化 `proxy-providers`、MRS 二进制规则集与 Zashboard 控制台组合在一起，你就拥有了一套完全不依赖特定桌面商业壳、可跨平台平滑迁移的现代代理基础设施。无论未来更换哪家机场订阅或升级哪台硬件设备，只需替换配置文件中的一条订阅 URL，即可在几十秒内完整恢复原有的分流精度与网络体验。

---

## 八、TUN 虚拟网卡、TProxy 透明网关与 Linux 内核调优

在桌面 GUI 软件里，开启 TUN 往往只是一个图形开关；但在纯 Mihomo 二进制或无头网关部署中，必须直接在 `config.yaml` 中精确声明 `tun` 区块参数，并配合宿主机内核网络参数，才能保证多设备并发转发时既不丢包、又不与内网服务发生路由打架。

### 8.1 Mihomo `tun` 核心配置模板与字段精解

以下是一份适用于 Linux 网关、Docker 宿主机及高级桌面配置的 `tun` 区块标准写法：

```yaml
tun:
  enable: true
  stack: mixed
  dns-hijack:
    - "any:53"
    - "tcp://any:53"
  auto-route: true
  auto-redirect: true
  auto-detect-interface: true
  strict-route: true
  mtu: 1500
  gso: true
  gso-max-size: 65536
  route-exclude-address:
    - 192.168.0.0/16
    - 10.0.0.0/8
    - 172.16.0.0/12
    - fc00::/7
```

逐项工程参数拆解：
1. **`stack` 协议栈选型**：可选 `system`、`gvisor` 与 `mixed`。在 Linux 环境下，`system` 协议栈直接复用宿主机的内核 TCP/IP 协议栈处理数据，吞吐能力极高且 CPU 占用低；`mixed` 则采用 `system` 处理 TCP、`gvisor` 用户态处理 UDP，在面对复杂 NAT 或奇异 UDP 数据包时容错率更高；只有当容器环境内核版本极老或受限宿主机无法使用系统栈时，才降级选用纯 `gvisor`。
2. **`auto-redirect`（Linux nftables 加速）**：这是 Mihomo 针对 Linux 平台引入的高性能特性。当宿主机内核支持 `nftables` 时，开启 `auto-redirect: true` 可以利用底层转发规则大幅降低 TCP 流量进入用户态 TUN 设备的拷贝开销，在高并发下载或千兆宽带跑满场景下，CPU 占用率比传统纯 TUN 路由模式明显下降。
3. **`auto-detect-interface: true`**：让内核自动探测当前拥有默认路由的物理网卡（如 `eth0` 或 `ens33`）作为底层出站接口，彻底避免在宿主机拥有多个虚拟网桥（如 Docker `docker0`、KVM `virbr0`）时，代理流量误从虚拟网桥发包导致死循环。
4. **`route-exclude-address`**：显式声明从系统全局路由中排除的网段。除了常见的三类私有内网段外，如果你的服务器部署了 Tailscale、WireGuard 异地组网（常见网段 `100.64.0.0/10`）或企业内网段，务必将该网段补充进 `route-exclude-address`，防止异地组网流量被误吞进机场隧道。

### 8.2 作为局域网旁路由网关时的 Linux 系统调优

如果将运行纯 Mihomo 的一台迷你主机、树莓派或 Debian 虚拟机作为家庭或办公室的透明旁路由网关（其他设备把网关和 DNS 指向这台机器的局域网 IP），还必须在宿主机的 `/etc/sysctl.conf` 中开启 IP 转发与松散反向路径过滤：

```ini
net.ipv4.ip_forward = 1
net.ipv6.conf.all.forwarding = 1
net.ipv4.conf.all.rp_filter = 0
net.ipv4.conf.default.rp_filter = 0
```

修改后执行 `sysctl -p` 立即生效。同时需要注意：**千万不要把这台旁路由自身的默认网关也指向自己**，旁路由本机的网关必须老老实实指向拨号主路由；而当使用单臂旁路由架构时，若发现局域网内部分设备访问国内网页反而变慢，通常是因为主路由下发了错误的 ICMP 重定向或者未在旁路由配置好合理的 `nameserver-policy` 国内直连解析。

### 8.3 TUN 模式与 TProxy 模式在嵌入式路由器上的取舍

在 OpenWrt 软路由的 Mihomo 插件（如 Nikki / MihomoTProxy）中，通常提供 **TUN** 与 **TProxy** 两种透明代理驱动方式：
- **TProxy**：完全基于 Linux `iptables` / `nftables` 实现，不需要创建虚拟网卡接口，零虚拟网卡封装拆包开销，理论极限转发性能最高，特别适合处理器性能较弱的 ARM 嵌入式硬路由或老旧 x86 软路由；但配置复杂度较高，一旦防火墙规则链顺序与端口冲突，排查难度较大。
- **TUN**：通过创建虚拟接口配合路由表接管全部流量，对内核防火墙扩展模块的依赖极少，不容易与路由器上安装的其他端口转发、UPnP 或 Docker 防火墙规则打架，适合绝大多数现代 N100/J4125 等性能充裕的软路由与桌面服务器。

---

## 九、高级节点操控：`override` 参数覆写与 `dialer-proxy` 链式落地

很多时候我们不希望部署额外的 Sub-Store 中间件，而是想直接用纯 Mihomo 配置文件对机场下发的节点属性进行微调——比如强制开启 UDP 转发、为两家机场做名称前缀区分、或者通过链式代理实现固定干净出口 IP。Mihomo 内核原生在 `proxy-providers` 中提供了强大的字段覆盖能力。

### 9.1 利用 `override` 直接改造机场节点属性

在 `proxy-providers` 的单个机场定义块下方，可以直接嵌入 `override` 区块：

```yaml
proxy-providers:
  EdgeNova:
    type: http
    url: "https://你的边缘节点订阅链接"
    interval: 43200
    path: ./proxy_providers/edgenova.yaml
    override:
      additional-prefix: "[EdgeNova] "
      udp: true
      tfo: false
      skip-cert-verify: false
      dialer-proxy: ""
```

工程实用价值解析：
1. **`additional-prefix`**：当你同时挂载了多家机场订阅（例如把**边缘节点 EdgeNova** 作为主线，又把**极连云**或**光年梯**作为备选）时，不同机场的节点名称可能都叫“香港 01”“日本 02”。通过添加 `[EdgeNova] ` 前缀，在 MetaCubeXD 网页控制台里一眼就能分辨每条线路归属哪家机场，彻底告别重名混乱。
2. **`udp: true`**：部分老旧订阅转换后端在输出节点时漏掉了 `udp: true` 标记，导致在路由器或电脑上语音通话、联机游戏无法走通 UDP 转发。在 `override` 中显式强制开启 `udp: true`，可在本地内存中统一补齐（前提是机场节点本身支持 UDP 转发）。
3. **`skip-cert-verify: false`**：从安全审计角度出发，如果确认机场节点均使用正规可信域名证书，强制设为 `false` 可以防止中间人伪造证书劫持代理连接；仅当某家机场明确使用了自签名证书且无法验证时，才针对该 provider 单独开启。

### 9.2 进阶玩法：利用 `dialer-proxy` 搭建“专线 + 独享家宽 IP”链式代理

对于需要极高 IP 纯净度（例如跨境电商多店铺后台登录、海外支付风控审核、对机房 IP 高度敏感的 AI API 账户管理）的用户，单纯使用共享机场节点依然可能面临其他租户引发的 IP 污染。

通过 Mihomo 的 **`dialer-proxy`（前置代理）** 特性，可以把一条稳定的 IPLC 专线机场节点作为“高速跳板”，再去连接一台属于你自己独享的海外住宅 IP 或冷门干净落地 VPS：

```yaml
proxies:
  - name: "My-Clean-Landing-VPS"
    type: socks5
    server: 203.0.113.10
    port: 10808
    username: "user"
    password: "strong_password"
    dialer-proxy: "主力出口"
```

在这套配置中，当你需要访问敏感风控平台时，只需把对应域名规则指向 `My-Clean-Landing-VPS`。数据包的实际物理路径是：`本地设备 -> 边缘节点 IPLC 专线（负责稳定高速抗干扰跨海传输） -> 你的独享落地小鸡（负责提供干净稳定的专属出口 IP） -> 目标网站`。这既解决了直连海外廉价 VPS 晚高峰丢包严重的问题，又彻底隔离了共享机场 IP 的风控噪音。

---

## 十、低内存设备优化、持久化缓存与 API 自动化运维

纯 Mihomo 内核常被部署在内存只有 512 MB 或 1 GB 的嵌入式软路由、入门级 NAS 或云主机上。如果不对内存和磁盘缓存做适当约束，长期运行数周后可能会遇到进程因内存溢出（OOM）被系统强杀的情况。

### 10.1 启用状态持久化避免重启丢配置

在 `config.yaml` 中加入 `profile` 区块：

```yaml
profile:
  store-selected: true
  store-fake-ip: true
```

- **`store-selected: true`**：记录你在网页控制台里手动选中的节点（例如你在「AI 服务专用」组选了“日本 03”）。一旦路由器断电重启或宿主机重起，Mihomo 会自动恢复你上次选定的节点，不会重新退回列表里的第一个默认节点。
- **`store-fake-ip: true`**：将 Fake-IP 映射表持久化写入工作目录下的 `cache.db` 文件中，消除重启瞬间已打开网页的解析错乱。

### 10.2 限制 Go 运行时内存上限与日志轮转

由于 Mihomo 使用 Go 语言开发，Go 运行时默认会在宿主机可用内存充足时延迟垃圾回收（GC）以换取更高吞吐。如果在 512 MB 内存的路由器上运行并挂载了较大的规则集，可以在 `systemd` 服务文件或 Docker 环境变量中添加 Go 软内存上限控制：

```ini
Environment="GOMEMLIMIT=150MiB"
```

设置 `GOMEMLIMIT=150MiB` 后，一旦内核堆内存接近 150 MB，Go 垃圾回收器就会主动积极回收空闲内存，防止把整台小内存设备拖垮。同时，生产环境长期挂机建议将 `config.yaml` 中的 `log-level` 保持在 `warning` 或 `info`，切忌一直开着 `debug` 级别写日志，以免在数周内塞满嵌入式设备有限的闪存空间。

### 10.3 利用 RESTful API 实现定时切换与热重载

由于 Mihomo 对外暴露了标准的本地控制接口，配合简单的 `curl` 脚本与 Linux `crontab` 定时任务，可以实现高度自动化的运维动作：
- **不停机热重载配置**：当你通过 SSH 修改了本地 `config.yaml` 新增一条规则后，不需要粗暴执行 `systemctl restart mihomo` 导致所有正在下载的文件或 SSH 会话断线，只需执行一条 API 调用即可在毫秒级平滑重载配置：
  ```bash
  curl -X PUT "http://127.0.0.1:9090/configs?force=true" \
    -H "Authorization: Bearer PleaseChangeThisToAStrongRandomToken" \
    -H "Content-Type: application/json" \
    -d '{"path": "/etc/mihomo/config.yaml"}'
  ```
- **主动触发订阅刷新**：如果你把 `proxy-providers` 的自动拉取间隔设得很长，也可以在每次需要手动刷新所有外部机场节点时，通过调用 `PUT /providers/proxies/{ProviderName}` 接口瞬间完成节点同步，无需登录网页控制台逐个点击。

通过这一套从配置文件架构、动态 `proxy-providers` 挂载、TUN/TProxy 内核转发、`override` 与 `dialer-proxy` 深度定制到 `GOMEMLIMIT` 内存调优的完整组合拳，纯 Mihomo 内核能够以极低的资源占用，在任意桌面工作站、Linux 服务器或家庭软路由上长期稳定运转。

---

## 十一、主流协议 YAML 节点字段核对与异常节点手动排错

在实际使用纯 Mihomo 时，偶尔会遇到某家机场面板下发的单个新协议节点无法连通，或者需要自己手动向 `proxies:` 区块补充一条自建/独享节点。掌握五大主流协议在 Mihomo YAML 中的标准字段结构，能够直接通过肉眼排查出参数缺失或拼写错位。

### 11.1 五大协议标准节点字段速查表

| 协议类型 (`type`) | 关键必填字段 | 常见易错参数与调优细节 |
| :--- | :--- | :--- |
| **`ss` (Shadowsocks)** | `name`, `type`, `server`, `port`, `cipher`, `password` | 支持 AEAD 与 `2022-blake3-*` 新一代加密套件；若节点开启了 `udp: true`，需确认机场服务端已放行 UDP 转发；带 `obfs` 混淆的旧节点需核对 `plugin` 与 `plugin-opts` 缩进 |
| **`vmess` (V2Ray)** | `name`, `type`, `server`, `port`, `uuid`, `alterId`, `cipher` | 现代 V2Ray 节点 `alterId` 通常为 `0`、`cipher` 为 `auto`；若使用 WebSocket 传输，需完整填写 `network: ws` 与 `ws-opts: {path: "...", headers: {Host: "..."}}`；开启 TLS 时须确认 `servername` 与 `client-fingerprint` |
| **`trojan`** | `name`, `type`, `server`, `port`, `password`, `sni` | 底层强依赖 TLS；当使用国内专线中转入口时，`server` 填中转机 IP/域名，`sni` 必须保留海外落地机原始证书域名，切勿把两者混改导致证书校验失败 |
| **`vless` (Vision / Reality)** | `name`, `type`, `server`, `port`, `uuid`, `network`, `tls`, `servername`, `client-fingerprint` | 启用 XTLS Vision 流控需加上 `flow: xtls-rprx-vision`；启用 Reality 无证书伪装时，必须包含 `reality-opts: {public-key: "...", short-id: "..."}` 以及有效的 `client-fingerprint`（如 `chrome`） |
| **`hysteria2`** | `name`, `type`, `server`, `port`, `password` | 基于 QUIC（UDP）传输；可配置 `up` 与 `down` 带宽上限（如 `"100 Mbps"`）避免拥塞控制过激；支持 `ports` 端口跳跃（如 `"20000-30000"`）与 `obfs: salamander`、`obfs-password` 混淆 |

### 11.2 核对机场协议与本地内核版本匹配

当订阅中出现大量 `vless` 或 `hysteria2` 节点（例如**光年梯 Lightyear** 或**可信云 Kosing Cloud** 的部分线路）时，如果直接拉取后在日志里看到 `unsupported proxy type` 报错，首先检查运行中的 Mihomo 版本号（执行 `mihomo -v`）。旧版遗留的 Clash 1.x 内核完全不认识这些现代协议，必须升级至最新的 Mihomo 稳定发布版；而对于**边缘节点 (EdgeNova)** 等全线采用成熟 `V2Ray`、`Trojan`、`Shadowsocks` 协议的 IPLC 专线机场，几乎所有版本的 Mihomo 内核都能做到零兼容障碍直接跑满性能。

---

## 十二、多用户共享鉴权、局域网本地域名解析与防火墙加固

当你将 Mihomo 部署在家庭软路由、办公室共享网关或实验室服务器上，供多台电脑、手机和智能设备共同接入时，安全性与内网服务可达性是必须加固的两道防线。

### 12.1 为代理端口配置 `authentication` 多用户认证与网段豁免

一旦在 `config.yaml` 中开启了 `allow-lan: true`，任何连上同一路由器的设备都可以指向你的 `7890` 端口。若机器同时位于半公开办公网或带有公网 IP 的云主机上，必须通过以下配置锁死未授权访问：

```yaml
authentication:
  - "alice:StrongPass2026!"
  - "bob:OfficeNet8899#"
skip-auth-prefixes:
  - 127.0.0.1/8
  - 192.168.1.0/24
  - ::1/128
```

配置解析：`authentication` 为 HTTP/SOCKS5 入站启用用户名与密码校验；而 `skip-auth-prefixes` 则允许本机回环（`127.0.0.1/8`）及完全受信任的家庭主网段（`192.168.1.0/24`）免密直连，既方便家里手机、电视盒子无缝使用，又能把外部陌生扫描流量与访客 Wi-Fi 网段彻底拒之门外。

### 12.2 配合 `hosts` 模块实现 Homelab 内网域名高速解析

很多用户在家里搭建了 NAS（群晖/威联通）、Home Assistant 智能家居或本地 GitLab，习惯用 `nas.home`、`ha.local` 之类的私有域名访问。在 Mihomo 接管全屋 DNS 后，如果这些私有域名没有在 `hosts` 里提前声明，请求可能会被送往外部 DoH 服务器导致解析返回 `NXDOMAIN`。

在 `config.yaml` 的顶级区块中补充 `hosts:` 静态映射即可完美解决：

```yaml
hosts:
  "nas.home": 192.168.1.100
  "ha.home": 192.168.1.105
  "*.lab.internal": 192.168.1.200
```

同时确保 `dns.use-hosts: true` 处于默认开启状态。这样局域网内任何设备访问 `nas.home` 时，Mihomo 会以零网络延迟直接返回 `192.168.1.100` 并在路由层匹配 `GEOIP,LAN,DIRECT` 直连，既安全又彻底消除了内网服务断联隐患。

### 12.3 防火墙端口收口检查

部署完毕后，在 Linux 宿主机执行 `ss -tulnp | grep mihomo` 检查监听状态：
- 若仅本机使用，`7890`（`mixed-port`）与 `9090`（`external-controller`）应明确绑定在 `127.0.0.1` 上，外部网卡完全不可见。
- 若作为局域网网关开放了 `0.0.0.0`，务必在宿主机防火墙（`ufw` 或 `nftables`）中限制仅允许内网网段（如 `192.168.0.0/16`）访问这两个端口，坚决禁止向公网暴露任何代理端口或未加密的控制接口。

---

## 十三、Mihomo 性能与稳定性的三个隐藏陷阱：规则格式、正则回溯与健康检查风暴

当你的 Mihomo 配置从个人电脑迁移到长期 7×24 小时运行的服务器或软路由时，微小的配置冗余会在数周的连续运行中被不断放大。避开以下三个常见性能陷阱，能让内核长期维持低内存与极低 CPU 负载：

### 13.1 全面以 `.mrs` 替换传统文本类 `rule-providers`

部分用户习惯在网上复制多年前流传的 `behavior: classical` 纯文本或 YAML 规则集（单个文件动辄包含 2 万到 5 万条 `DOMAIN-SUFFIX` 规则）。在 Mihomo 启动或定时刷新时，解析此类纯文本规则会瞬间吃掉大量内存用于构建字符串字典树；而采用现代 **`format: mrs`** 的二进制规则集（适用于 `domain` 与 `ipcidr` 行为），加载耗时通常以毫秒计，且内存占用仅为纯文本的几分之一。日常使用中，建议将所有能找到 `.mrs` 源的规则（如 `geosite:cn`、`geoip:cn`、广告拦截与 AI 分类集）全部统一为 `mrs` 格式。

### 13.2 节制使用 `DOMAIN-REGEX` 复杂正则表达式

Mihomo 支持在 `rules` 中编写 `DOMAIN-REGEX` 正则匹配规则，以及在 `proxy-providers` 中使用 `filter` 正则过滤节点。
- 节点的 `filter` 仅在拉取订阅更新时执行一次，几乎不消耗日常流量转发性能；
- 但写在 `rules:` 中的 `DOMAIN-REGEX` 会对**每一次未命中前面规则的新建连接**执行正则匹配。如果将几十条复杂的通配符回溯正则放在 `rules` 顶部，在浏览图片密集型网页或并发下载时会导致明显的 CPU 峰值波动。因此规则编写应坚持“能用 `DOMAIN-SUFFIX`（域名后缀）和 `DOMAIN`（精确域名）解决的，绝不滥用 `DOMAIN-REGEX`”。

### 13.3 合理控制 `proxy-providers` 的 `health-check` 间隔

如果你在 `config.yaml` 中同时挂载了三四家机场（每家各有 50 到 100 个节点），且将所有 provider 的 `health-check.interval` 都设成 60 秒并关闭了 `lazy: true`，内核每分钟都会对外发起数百次并发 TLS 探测。这不仅容易在家庭弱性能路由器上触发 NAT 连接数上限，还可能被机场防火墙误判为异常探测。

稳健的工程配置应当做到：**主力机场 `interval` 设为 `300` 到 `600` 秒且开启 `lazy: true`，备用机场 `interval` 设为 `1800` 秒（30 分钟）或直接由 `fallback` 按需探测**，从而在可用性监控与网络安静度之间取得最佳平衡。

### 13.4 跨版本升级前的配置文件平滑校验习惯

每次准备将 Linux 服务器、Docker 容器或软路由中的 Mihomo 内核升级至新版前，建议不要直接替换二进制并盲目重启服务，而是先将新版二进制下载到临时路径，在命令行执行一次试运行校验（`./mihomo-new -t -d /etc/mihomo`）。只有看到终端明确输出 `test is successful` 且没有任何废弃字段警告，才覆盖旧版本二进制并执行 `systemctl restart mihomo`。如果日常已经将 `config.yaml` 与自定义规则集纳入私有 Git 仓库或本地定时备份，即便遇到极少数上游配置语法变动，也能在数十秒内完成版本回退，彻底保障家庭与办公网络的连续可用性。

---

## 十四、复杂校园网与多出口环境下的 Mihomo 路由隔离方案

在高校宿舍、合租公寓或带有二级路由器的办公环境中使用纯 Mihomo 时，经常会遇到两类特殊网络干扰：一是校园网认证系统（Captive Portal）拦截未认证前的全部外网请求；二是局域网内部存在多台 NAS、打印机或私有内网网段（如 `10.x.x.x` 学校内网资源库）需要直连高速访问。

要让纯 Mihomo 在此类复杂环境下依然保持零干扰运行，必须在 `config.yaml` 中做好三层隔离：
1. **DNS 层的认证域名豁免**：在 `dns.fake-ip-filter` 与 `rules` 顶部显式保留校园网认证域名（例如 `*.edu.cn` 或具体的认证网关域名 `auth.xxx.edu.cn`）以及微软/苹果联网检测域名，强制走 `DIRECT` 与系统直连 DNS，确保每次断网重连后认证页面能够顺利弹出。
2. **私有网段与教育网 IP 段直连**：除了常见的 `GEOIP,LAN,DIRECT,no-resolve`，在高校环境下建议将整个教育网 IP 段或学校内网 `10.0.0.0/8`、`172.16.0.0/12` 放在规则最顶端直接放行，避免访问校内知网、教务系统或内网 GitLab 时被错误送入海外机场节点导致被封禁或速度骤降。
3. **协议穿透性优先选型**：校园网防火墙对大流量外部 UDP 经常实施严格限速，因此在策略组配置时，优先将基于 TCP+TLS 传输的 **Trojan** 或 **V2Ray / Shadowsocks** 专线节点（如全站唯一重点主推品牌**边缘节点 EdgeNova** 的全线 IPLC 节点）设为主力出口，仅在确认所在网络完全放行 UDP 后再启用 Hysteria2 或 TUIC 节点。

---

## 十五、Mihomo 配置发布前自动化核验流水线

无论是维护个人笔记本、实验室 Linux 主机还是全家依赖的软路由，在每次修改 `config.yaml` 或更新订阅模板后，建议养成一套三步自动化校验习惯：
1. **语法与字段预检**：在终端运行 `mihomo -t -d /etc/mihomo`，确保零 YAML 缩进错误与零废弃字段警告。
2. **核心接口与连通性验证**：重载服务后通过本地控制接口或 Zashboard 面板确认所有 `proxy-providers` 与 `rule-providers` 均已正常加载出非零条目，且分别用浏览器或 `curl` 测试一个国内域名与一个海外域名，确保规则命中与期望完全一致。
3. **定期审计流量消耗**：对照机场官网面板（如边缘节点 1.0x 倍率扣流统计）与本地连接监控记录，及时剔除异常偷跑的后台进程规则，确保整套代理架构长期安静、高效且可预测。

