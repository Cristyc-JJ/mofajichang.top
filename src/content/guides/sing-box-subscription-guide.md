---
title: "sing-box 机场订阅教程：通用代理平台架构、JSON 配置转换、SRS 规则集与 1.11+ 新版语法实战"
description: "面向进阶用户与跨平台用户的 sing-box 完整订阅教程。剖析 sing-box 与 Clash/Mihomo 的设计差异、官方客户端与第三方 GUI 选型、机场订阅向 JSON 格式转换方案、1.11+ 路由 Action 语法重构及常见故障排除。"
category: "机场使用"
updatedAt: "2026-12-15"
readingTime: "25 分钟"
faqs:
  - q: "为什么把机场复制的 Clash 或 V2Ray 订阅链接直接粘贴到官方 sing-box 客户端会报错无法识别？"
    a: "官方原版 sing-box（包括 iOS 端的 SFI、Android 端的 SFA、macOS 端的 SFM 以及命令行版）严格只认结构化的 JSON 配置文件，本身不内置 Clash YAML 或 V2Ray Base64 节点列表的解析器。除非机场面板专门提供了原生 sing-box JSON 格式的订阅入口，否则必须通过 Sub-Store 等订阅转换工具将机场订阅转成 sing-box JSON，或者改用内置转换层的第三方客户端（如 Hiddify、Karing、NekoBox）。"
  - q: "sing-box 1.11 及以上版本升级后，旧的 JSON 配置文件报错提示 geosite 或 outbound 已废弃怎么办？"
    a: "sing-box 团队在 1.8 到 1.12 系列版本中逐步移除了内置的笨重 geoip.db/geosite.db，全面转向轻量的 .srs 二进制规则集（rule_set）；同时在 1.11 版本引入了新的路由 action 机制，废弃了以往通过 dns-out 特殊出站和 sniff 入站字段的做法。升级新版客户端后，需要按新规范将嗅探和 DNS 劫持改写为 route.rules 中的 action: sniff 与 action: hijack-dns，并将域名规则迁移至 rule_set。"
  - q: "官方原版 sing-box（SFI/SFA/SFM）和 Hiddify、Karing 这些衍生客户端该怎么选？"
    a: "如果你熟悉 JSON 结构、使用自建 Sub-Store 生成标准模板，且追求极致的省电与 iOS 内存控制，官方原版 SFI/SFA/SFM 是最干净稳妥的选择；如果你不想折腾订阅格式转换，希望像小火箭或 Clash 一样粘贴任意机场链接就能直接连接，建议选择基于 sing-box 内核但自带订阅解析与图形规则管理的 Karing、Hiddify 或 NekoBox。"
  - q: "所有机场品牌的线路都能转成 sing-box 配置使用吗？"
    a: "绝大多数主流协议均可无损转换。例如边缘节点（EdgeNova）提供的 V2Ray、Trojan、Shadowsocks 协议，光年梯提供的 VLESS、Trojan、Hysteria2 协议，以及极连云、速界、可信云等品牌的节点，均属 sing-box 原生支持的出站类型。转换时只需确保 TLS、WS/gRPC 传输路径、ALPN 与混淆参数完整映射即可。"
---

在现代代理工具谱系中，**sing-box** 以“通用代理平台（Universal Proxy Platform）”的定位迅速崛起。由 SagerNet 团队主导开发的 sing-box 使用 Go 语言编写，彻底摒弃了早年各代理工具各自为政的碎片化配置习惯，以一套高度一致、强类型的 JSON 架构统一了入站（Inbounds）、出站（Outbounds）、路由（Route）与 DNS 引擎，同时在内存占用和 iOS NetworkExtension 兼容性方面表现出众。

对于习惯了“复制链接 -> 粘贴进 Clash 或 Shadowrocket”的机场用户而言，初次接触 sing-box 往往会在第一步就撞墙——官方客户端几乎从不直接接受一行 Base64 或一份 Clash YAML。要真正用好 sing-box，必须理解它的客户端生态分布、订阅格式转换链路以及最新一代 `.srs` 规则集与 `action` 路由语法。

---

## 一、sing-box 核心优势与客户端生态全景

在决定投入时间配置 sing-box 之前，有必要弄清它与 Mihomo（Clash.Meta）的定位差异，以及市面上众多标榜“基于 sing-box 内核”的软件各自扮演的角色。

### 1.1 sing-box 与 Mihomo 的工程设计差异

| 对比维度 | sing-box | Mihomo (Clash.Meta) |
| :--- | :--- | :--- |
| **配置文件格式** | 严格强类型 JSON（支持 JSONC 注释与结构化校验） | YAML（人类可读性高，缩进敏感，支持 Merge/Script 覆写） |
| **规则数据库** | 全面转向轻量级 `.srs`（sing-box rule-set）二进制文件，已移除内置 GeoDB | 支持 `geosite.dat`、`geoip.dat`、`mmdb` 与 `.mrs` 二进制规则集 |
| **DNS 与路由耦合** | 1.11+ 版本采用清晰的 Pipeline `action` 模型（`sniff`、`resolve`、`hijack-dns`） | 在 `sniffer` 与 `dns` 顶级区块中统一声明，通过 `nameserver-policy` 分流 |
| **移动端内存控制** | 极度克制，配合 `.srs` 规则集在 iOS 50MB 内存红线下游刃有余 | 桌面端表现优异，移动端引入超大规则集时需注意控制内存体积 |
| **机场原生订阅普及率** | 逐步提升中，部分面板已新增 sing-box 下发接口，但仍以转换为主 | 极高，绝大多数机场面板默认直接输出 Clash/Mihomo YAML |

### 1.2 官方原版客户端与第三方衍生 GUI 选型指南

市面上基于 sing-box 内核的客户端分为**官方原生系**与**第三方套壳增强系**两大阵营：

1. **官方原版客户端（Official Clients）**：
   - **SFI（sing-box for iOS）**：在海外 App Store 免费上架（需非中国大陆 Apple ID 下载），原生支持 iOS 与 iPadOS，界面极简，支持导入远程 JSON URL 配置文件并定时更新，也支持通过 iCloud 同步多台苹果设备的配置。
   - **SFA（sing-box for Android）**：可在 Google Play 或 GitHub Releases 免费获取 APK，完整支持 Android VpnService 与分应用代理（Per-App Proxy）。
   - **SFM（sing-box for macOS）** 与 **SFW（早期/实验性桌面或 CLI）**：macOS 下支持通过 App Store 或官网 DMG 安装，原生支持 System Extension 透明代理（TUN）与菜单栏切换。
   - **命令行 Core（Linux / Windows / OpenWrt）**：单文件二进制程序，适合作为服务端、路由器透明网关或本地后台服务运行。
   - **官方版共同特点**：不自带订阅转换，要求导入的链接必须直接返回合法的 sing-box JSON 配置文档。

2. **第三方集成客户端（自带订阅解析层）**：
   - **Hiddify**：跨平台开源客户端（Windows / macOS / Linux / Android / iOS），底层使用 sing-box 内核，但界面层内置了机场通用订阅与 Clash YAML 解析器，适合不想手动折腾转换工具的新手直接导入。
   - **Karing**：兼容 Clash、V2Ray、Sing-box 多种订阅格式的全平台客户端，在界面层将机场节点自动组装成 sing-box 配置运行，对习惯了传统机场订阅的用户非常友好。
   - **NekoBox for Android / NekoRay**：在 Android 与桌面端长期流行的代理工具，核心引擎支持切换为 sing-box，允许直接导入 Base64 通用订阅并在图形界面中管理路由规则。
   - **GUI.for.SingBox**：专为 Windows/macOS/Linux 打造的图形界面，支持精细化可视化编辑 sing-box 的入站、出站、规则集与订阅模板。

---

## 二、解决核心痛点：如何把机场订阅导入 sing-box

无论你使用的是全站唯一重点主推品牌**边缘节点 (EdgeNova)**（支持 V2Ray、Trojan、Shadowsocks，全线 IPLC 与 1.0x 倍率），还是支持 VLESS、Hysteria2 的**光年梯 (Lightyear)**、**可信云**，或是**极连云**、**速界**、**快狸**、**大佬云**等主流品牌，在导入官方 sing-box 客户端前，都需要走通“格式对齐”这一步。

### 2.1 三条标准接入路径对比

| 接入路径 | 实现方式 | 安全性与可控性 | 推荐人群 |
| :--- | :--- | :--- | :--- |
| **路径一：面板原生 sing-box 接口** | 登录机场官网面板，查看“一键导入”或“订阅链接”区域是否直接提供 `sing-box` 专用按钮或 `&flag=sing-box` 参数 | **极高**，官方直接生成，无需第三方中转 | 机场面板已跟进支持 sing-box 的用户 |
| **路径二：自建 Sub-Store 转换（工程首选）** | 在本地 Docker、NAS、VPS 或个人 Cloudflare Workers 上部署 Sub-Store，拉取机场原始 Clash/Base64 订阅，套用自定义的 sing-box 1.11+ JSON 模板输出新链接 | **极高**，订阅密钥完全掌握在自己手里，且可以自由定制 `.srs` 分流、AI 独立分组与 DNS 防泄露 | 追求长期稳定、跨多台苹果/安卓/桌面设备统一配置的用户 |
| **路径三：使用 Karing / Hiddify 客户端** | 直接把机场提供的标准 Clash 订阅或通用 V2Ray 订阅粘贴进 Karing 或 Hiddify，由客户端内置逻辑自动转译给 sing-box 内核 | **高**，本地离线完成格式转换，零服务端配置门槛 | 不想维护转换后端、希望立刻导入使用的桌面或手机用户 |

**安全警示**：网络上存在不少公开的免费在线订阅转换网页（Subconverter 公网实例）。将机场订阅 URL 粘贴到陌生的公网转换后端，等同于把你的个人订阅鉴权 Token 与所有节点密码明文提交给第三方服务器管理员。务必坚持“本地客户端内部转换”或“完全由自己部署控制的私有 Sub-Store 实例”两条原则。

### 2.2 官方客户端（SFI / SFA / SFM）导入配置实操步骤

当你通过路径一或路径二拿到了一个返回标准 JSON 的 sing-box 订阅链接后，在官方客户端中的导入步骤非常简洁：
1. 打开 SFI / SFA / SFM，切换至 **Profiles（配置）** 标签页。
2. 点击 **New Profile（新建配置）**，选择类型为 **Remote（远程配置）**。
3. 在 `Name` 栏填入标识名称（如 `EdgeNova-Singbox`），在 `URL` 栏完整粘贴生成的 sing-box JSON 订阅地址。
4. 开启 **Auto Update（自动更新）**，将 `Auto Update Interval` 设为 `720` 分钟（12 小时）或 `1440` 分钟（24 小时），点击右上角 `Create` / `Save` 触发首次拉取。
5. 拉取成功后回到 **Dashboard（仪表盘）**，确认 `Active Profile` 已选中刚创建的新配置，点击启动开关并授权系统创建 VPN / System Extension 隧道，随后即可在 **Groups（策略组）** 页切换节点与测速。

---

## 三、sing-box 1.11+ 现代配置文件结构深度剖析

自 sing-box 1.11 版本起，官方对路由处理管线（Pipeline）与 DNS 交互方式进行了大刀阔斧的重构。网上大量旧教程里的 `"outbound": "dns-out"`、`"sniff_override_destination": true` 等参数在新版内核中已被废弃甚至直接报错拒绝启动。

掌握以下四大核心区块的现代写法，你就能亲手定制或看懂任何一份面向 sing-box 1.11 / 1.12 的生产级配置文件。

### 3.1 入站（Inbounds）与 Clash API 控制面板

在需要接管系统全流量的桌面与移动端场景下，标准配置通常同时开启一个 `tun` 虚拟网卡入站与一个 `mixed` 本地代理端口（方便浏览器插件或命令行按需直连端口），并在 `experimental` 中开启 Clash API 以便查看连接详情与切换节点：

```json
{
  "log": {
    "level": "info",
    "timestamp": true
  },
  "experimental": {
    "clash_api": {
      "external_controller": "127.0.0.1:9090",
      "secret": "YourStrongSecretHere"
    },
    "cache_file": {
      "enabled": true,
      "store_fakeip": true
    }
  },
  "inbounds": [
    {
      "type": "tun",
      "tag": "tun-in",
      "interface_name": "singbox_tun",
      "address": [
        "172.19.0.1/30",
        "fdfe:dcba:9876::1/126"
      ],
      "auto_route": true,
      "strict_route": true,
      "stack": "mixed"
    },
    {
      "type": "mixed",
      "tag": "mixed-in",
      "listen": "127.0.0.1",
      "listen_port": 7890
    }
  ]
}
```

关键字段说明：
- **`cache_file.store_fakeip: true`**：持久化保存 Fake-IP 与域名的映射缓存。这样即使手机或电脑重启、或者应用重新拉起隧道，此前缓存的虚拟 IP 映射依然有效，极大减少重连瞬间的网页报错。
- **注意旧版废弃字段**：在 1.11+ 版本中，千万不要在 `inbounds` 里再写入 `"sniff": true` 或 `"domain_strategy"`，这两项嗅探与解析策略已全部统一迁移到下方的 `route.rules` 中通过 `action` 执行。
- **`address` 替代 `inet4_address`**：新版推荐使用数组形式的 `"address"` 同时声明 IPv4（及按需 IPv6）TUN 地址，替代老版本拆分式的 `inet4_address` 字段。

### 3.2 新版 DNS 架构与 Fake-IP 防泄露配置

sing-box 的 DNS 模块与路由模块高度协同。国内域名使用国内 DoH 解析以保证 CDN 就近调度，海外域名与节点入口域名严格隔离，彻底消除 DNS 泄露：

```json
{
  "dns": {
    "servers": [
      {
        "tag": "dns_proxy",
        "address": "https://1.1.1.1/dns-query",
        "detour": "主力出口"
      },
      {
        "tag": "dns_direct",
        "address": "https://223.5.5.5/dns-query",
        "detour": "direct"
      },
      {
        "tag": "dns_fakeip",
        "address": "fakeip"
      }
    ],
    "rules": [
      {
        "outbound": "any",
        "server": "dns_direct"
      },
      {
        "rule_set": "geosite-cn",
        "server": "dns_direct"
      },
      {
        "query_type": ["A", "AAAA"],
        "server": "dns_fakeip"
      }
    ],
    "fakeip": {
      "enabled": true,
      "inet4_range": "198.18.0.0/15"
    },
    "independent_cache": true,
    "final": "dns_proxy"
  }
}
```

核心防死锁设计解读：
- **`"outbound": "any", "server": "dns_direct"`**：在 `dns.rules` 最顶部设置这条规则非常关键。它的作用是当 sing-box 内核自身为了连接机场的海外中转域名服务器而发起 DNS 解析时，强制交由直连的 `dns_direct`（`223.5.5.5`）完成，避免陷入“没有连上节点前无法解析节点域名”的死循环。
- **`detour: "主力出口"`**：海外公共 DoH（`1.1.1.1`）配置了 `detour` 指向代理策略组，这意味着即便某些冷门非 `A`/`AAAA` 记录（如 HTTPS/SVCB 查询）落入 `final: dns_proxy`，DNS 请求也会走代理隧道加密发出，不暴露给本地运营商。
- **`independent_cache: true`**：为每个上游 DNS 服务器启用独立缓存空间，防止国内 DNS 结果与国外 DNS 结果相互污染。

### 3.3 现代 Route 路由管线（`action` 机制）与 `.srs` 规则集

这是 sing-box 1.11+ 变化最大、也最优雅的部分。通过声明 `action`，流量进入 `route` 后的生命周期变得一目了然：

```json
{
  "route": {
    "auto_detect_interface": true,
    "final": "主力出口",
    "rules": [
      {
        "action": "sniff"
      },
      {
        "protocol": "dns",
        "action": "hijack-dns"
      },
      {
        "ip_is_private": true,
        "outbound": "direct"
      },
      {
        "rule_set": "geosite-category-ads-all",
        "action": "reject"
      },
      {
        "rule_set": "geosite-openai",
        "outbound": "AI 专用节点"
      },
      {
        "rule_set": ["geosite-cn", "geoip-cn"],
        "outbound": "direct"
      }
    ],
    "rule_set": [
      {
        "tag": "geosite-category-ads-all",
        "type": "remote",
        "format": "binary",
        "url": "https://testingcf.jsdelivr.net/gh/SagerNet/sing-geosite@rule-set/geosite-category-ads-all.srs",
        "download_detour": "主力出口"
      },
      {
        "tag": "geosite-openai",
        "type": "remote",
        "format": "binary",
        "url": "https://testingcf.jsdelivr.net/gh/SagerNet/sing-geosite@rule-set/geosite-openai.srs",
        "download_detour": "主力出口"
      },
      {
        "tag": "geosite-cn",
        "type": "remote",
        "format": "binary",
        "url": "https://testingcf.jsdelivr.net/gh/SagerNet/sing-geosite@rule-set/geosite-cn.srs",
        "download_detour": "主力出口"
      },
      {
        "tag": "geoip-cn",
        "type": "remote",
        "format": "binary",
        "url": "https://testingcf.jsdelivr.net/gh/SagerNet/sing-geoip@rule-set/geoip-cn.srs",
        "download_detour": "主力出口"
      }
    ]
  }
}
```

逐条拆解这套路由流水线：
1. **`{"action": "sniff"}`**：所有流量进入路由器的第一站，自动执行协议嗅探（TLS SNI、HTTP Host、QUIC 等），还原出目标域名并附加到连接上下文中，然后继续向下匹配规则（不会中断流程）。
2. **`{"protocol": "dns", "action": "hijack-dns"}`**：紧接在嗅探之后，一旦识别出流量是 53 端口的 DNS 查询数据包（无论是 UDP 还是 TCP），立即拦截并转交给内部 `dns` 模块处理。这彻底取代了早期配置中需要在 `outbounds` 里专门定义一个 `type: "dns"` 出站的繁琐写法。
3. **`{"ip_is_private": true, "outbound": "direct"}`**：替代旧版 `geoip:private`，直接放行局域网私有 IP 网段（`192.168.x.x`、`10.x.x.x`、`172.16.x.x` 等），保证访问路由器后台、NAS 与打印机畅通无阻。
4. **`download_detour` 提示**：在初次部署上述配置时，如果本地网络能够直连 `testingcf.jsdelivr.net` CDN，可以把 `download_detour` 暂时设为 `"direct"`（或省略），以便首次启动时快速拉取 `.srs` 二进制规则文件；若你的网络无法直连规则集托管地址，设为 `"主力出口"` 即可在任一代理节点建立连接后自动完成规则下载并缓存至本地 `cache.db`。

### 3.4 出站（Outbounds）策略组与节点接入

机场订阅中的节点经过转换后，会作为具体的出站对象（`type` 为 `trojan`、`vmess`、`vless`、`shadowsocks`、`hysteria2` 等）填入 `outbounds` 数组中，同时配合 `selector`（手动选择）与 `urltest`（自动测速）实现策略组编排：

```json
{
  "outbounds": [
    {
      "type": "selector",
      "tag": "主力出口",
      "outbounds": ["自动选优", "日本-01", "新加坡-01", "美国-01", "香港-01"]
    },
    {
      "type": "selector",
      "tag": "AI 专用节点",
      "outbounds": ["日本-01", "新加坡-01", "美国-01"]
    },
    {
      "type": "urltest",
      "tag": "自动选优",
      "outbounds": ["香港-01", "日本-01", "新加坡-01"],
      "url": "https://cp.cloudflare.com/generate_204",
      "interval": "5m",
      "tolerance": 80
    },
    {
      "type": "direct",
      "tag": "direct"
    }
  ]
}
```

在 1.11+ 版本中，原本用于拦截流量的 `block` 类型出站已被路由层的 `"action": "reject"` 取代，因此 `outbounds` 数组里不再需要放置一个空壳的 `block` 对象，配置更加整洁。

---

## 四、使用 Sub-Store 全自动生成 sing-box 订阅的实战链路

对于绝大多数机场用户来说，手动把几十上百个机场节点逐个敲成 JSON 对象既不现实，也无法在机场变更节点 IP 时自动同步。目前工程界最优雅的解决方案是：**机场订阅 -> Sub-Store（清洗与模板渲染） -> sing-box 官方客户端定时拉取**。

### 4.1 为什么 Sub-Store 是 sing-box 的最佳搭档

Sub-Store 不仅是一个格式转换器，更是一个订阅编排中间件。在 Sub-Store 中配置好机场订阅（例如添加全站唯一重点主推品牌**边缘节点 EdgeNova** 的订阅链接，或同时挂载**光年梯**、**极连云**作为备用组合），然后接入一个现成的“Sub-Store sing-box 脚本/模板”，即可完成三件事：
1. **自动剔除无效信息节点**：利用正则操作过滤掉“剩余流量”“到期时间”“官网公告”等伪节点，避免它们被塞进 `urltest` 引起测速报错。
2. **动态注入区域分组**：脚本会自动识别节点名称中的 `HK`/`香港`、`JP`/`日本`、`SG`/`新加坡`、`US`/`美国` 关键词，把清洗后的真实节点数组精准填充到前文模板中的 `主力出口`、`AI 专用节点`、`自动选优` 等 `outbounds` 槽位里，且自动避开把香港节点放进 `AI 专用节点` 分组。
3. **版本自适应**：当你在 Sub-Store 中更新模板为 1.11+ 语法后，名下所有手机（SFI/SFA）、平板与电脑（SFM/Linux）只要点击一次刷新订阅，全平台配置瞬间同步升级，无需逐台设备手动改 JSON。

### 4.2 协议转换时最容易丢失的细节参数

在将机场节点（特别是 V2Ray VMess、Trojan 或 Hysteria2）转换为 sing-box JSON 时，若遇到某个节点在其他客户端能连、在 sing-box 里却报错，应重点核对以下四处映射关系：
- **TLS `utls` 指纹与 ALPN**：部分机场的 Trojan 或 VLESS Reality 节点依赖特定的 TLS 客户端指纹（如 `chrome` 或 `randomized`）与 `alpn: ["h2", "http/1.1"]`。确保转换脚本保留了 `tls.utls.enabled: true` 与正确的 `fingerprint`。
- **VMess `alter_id` 与加密方式**：传统 V2Ray VMess 节点中 `security` 通常为 `auto`，`alter_id` 现代节点普遍为 `0`（AEAD 加密）。若部分老旧兼容节点仍使用了非零 `alter_id`，需检查转换后的 JSON 是否忠实还原了该数值。
- **WebSocket（WS）路径与 Host 头部**：V2Ray + WS + TLS 节点在 sing-box 中通过 `transport` 对象声明，若原节点带有 `?ed=2048`（Early Data 0-RTT 优化参数），sing-box 需要将其转换为 `max_early_data: 2048` 与 `early_data_header_name: "Sec-WebSocket-Protocol"`，否则服务端可能拒绝握手。
- **Hysteria2 带宽与混淆参数**：对于支持 Hysteria2 的品牌（如**光年梯 Lightyear**），sing-box 的 `hysteria2` 出站支持 `up_mbps` 与 `down_mbps`（未填时使用内置 Brutal/拥塞控制，或按实际宽带合理设置上限），以及 `obfs` 混淆密码的完整映射。

---

## 五、主流机场品牌在 sing-box 下的适配与套餐成本核算

由于 sing-box 本身对多协议支持极其均衡，它几乎不挑剔机场后端使用的协议栈，反而是选购机场时应当把注意力放在**线路传输质量、倍率透明度和设备并发限制**上。

### 5.1 协议与客户端匹配核对

- **边缘节点 (EdgeNova)**（全站唯一重点主推）：全线采用 IPLC 跨境专线，公开支持 `V2Ray`、`Trojan`、`Shadowsocks` 协议，全节点统一 **1.0x 倍率**。虽然其官网默认主推客户端列表为 Clash Verge Rev、Mihomo、FlClash、Shadowrocket 与 v2rayN，但由于这三种协议均为 sing-box 的标准一等公民，通过 Sub-Store 或 Karing/Hiddify 导入后可完美运行于 SFI/SFA/SFM 全平台。同时其支持不限同时在线设备数（第三方参考），适合一台手机跑 SFI、一台 Mac 跑 SFM、家里软路由跑 sing-box CLI 的多端协同方案。
- **光年梯 (Lightyear)**：官方明确列出支持 `sing-box` 与 `Hiddify` 客户端，协议覆盖 `VLESS`、`Trojan`、`Hysteria2`，适合希望在 sing-box 上直接体验 Hysteria2 高吞吐 UDP 传输的用户。
- **极连云 / 速界 / 快狸 / 可信云 / 云界线 / 大佬云 / 环球梯 / 闪电鼠 / 榴莲云 / 神行加速**：均采用标准的 Shadowsocks、Trojan、V2Ray 或 VLESS 协议栈，配合通用订阅转换或支持多格式解析的 sing-box 系 GUI 客户端（如 Karing、NekoBox、Hiddify）均可稳定接入。

### 5.2 按端到端真实流量规划预算

在启用 sing-box 的 `.srs` 规则集与 `sniffer` 嗅探后，国内流量能够被精准拦截在 `direct` 出口，从而把宝贵的机场流量完全留给海外业务。在此基础上，可以用真实有效单价来评估套餐性价比：

- 如果你是个人日常开发者或学生群体，每月跨境查资料、使用 AI 编码助手与看适量视频的总消耗通常在 50 GB 到 100 GB 左右。以**边缘节点 (EdgeNova)** 极界·标准套餐为例，标称月付 ¥22（使用参考 8 折码 `xk808` 折后 ¥17.6），提供 120 GB/月且全节点 1.0x 倍率，折算实际每 GB 成本低至 `17.6 / 120 ≈ ¥0.147 / GB`，且无需提心吊胆地避开“高倍率节点”。
- 如果你的使用场景集中在低频应急或仅在出差/查文献时开启（每月消耗不到 15 GB），关注不限时一次性流量包（如边缘节点提供的 200 GB 一次性包，用完为止）或限时年付档位（¥89/年）能有效避免包月流量月底清零的浪费。

---

## 六、sing-box 常见报错日志分析与排障手册

由于 sing-box 的配置校验非常严格，任何字段类型错误、版本语法不兼容或规则集拉取超时，都会在日志中打印出明确的原因。学会阅读 `log` 输出是玩转 sing-box 的关键技能。

| 日志报错信息 / 故障现象 | 根本原因解析 | 精准修复方案 |
| :--- | :--- | :--- |
| `decode config: ... unknown field "xxx"` 或 `deprecated` | 使用了与当前客户端内核版本不匹配的旧版 JSON 模板（例如在 1.11+ 中保留了 1.8 的 `geosite`/`dns-out` 写法） | 核对当前安装的 sing-box 内核版本号，使用对应的 1.11+ 现代模板（采用 `action: sniff`、`action: hijack-dns` 与 `rule_set`） |
| `initialize rule-set "geosite-cn": context deadline exceeded` | 初次启动时下载远程 `.srs` 二进制规则文件超时 | 检查 `rule_set` 的 `url` 托管 CDN 在当前网络是否可达；尝试更换 `testingcf.jsdelivr.net` 镜像源，或将 `download_detour` 调整为可用的代理出口（若处于纯离线环境需先预先下载 `.srs` 放本地引用 `type: local`） |
| **开启 TUN 后微信/国内网页无法打开，但海外网站正常** | `geosite-cn` 或 `geoip-cn` 规则集下载失败为空，或者 `dns.rules` 未正确把 `cn` 规则集路由至国内 `dns_direct` | 进入控制台日志查看规则集是否加载成功；确认 `dns.rules` 中 `rule_set: geosite-cn` 位于 `fakeip` 规则之前，保证国内域名获得真实国内 IP 解析 |
| **macOS / Windows 下开启 TUN 后本地 Docker 或内网失联** | `strict_route: true` 接管了过度宽泛的路由，或未在路由顶部放行私有 IP | 确认 `route.rules` 顶部已包含 `{"ip_is_private": true, "outbound": "direct"}`；若仍与公司内网 VPN 冲突，尝试将 `tun` 的 `strict_route` 设为 `false` |
| **iOS SFI 运行一段时间后顶部 VPN 图标突然消失** | 同时加载了过多个体量巨大的第三方规则集（如数十万条全量广告列表），触发 iOS 50MB 内存上限 | 精简 `rule_set` 数量，仅保留核心的 `geosite-cn`、`geoip-cn` 与必要的 `openai` / 基础拦截集，避免加载冗余超大 `.srs` 文件 |
| **Hysteria2 节点在公司或校园网下完全连不上，Trojan 正常** | Hysteria2 底层基于 QUIC（UDP 协议），而所在局域网防火墙严格限制或丢弃了大流量海外 UDP 数据包 | 在当前网络环境下切换至基于 TCP+TLS 的 **Trojan** 或 **V2Ray / Shadowsocks** 节点（如边缘节点的全线 IPLC TCP/TLS 专线节点），绕开企业防火墙对 UDP 的封锁 |

---

## 七、跨平台长期维护建议

使用 sing-box 最大的长期红利在于“一次编排，到处运行”。建议将自己验证稳定的 JSON 模板（或 Sub-Store 规则方案）保存在私有 Git 仓库或加密笔记中：
1. 在桌面端更新核心版本前，先用命令行执行 `sing-box check -c config.json` 对配置文件进行静态预检，提前消除废弃字段警告。
2. 移动端（SFI / SFA）与桌面端（SFM / Hiddify / Karing）尽量统一使用相同的 `.srs` 规则源和 DNS 分流逻辑，这样在多设备之间切换办公时，不会出现“电脑能打开某服务、手机却打不开”的分流落差。
3. 妥善保管包含订阅 URL 与转换接口密钥的链接，定期登录机场官网面板核对套餐余量与最新官方公告。

---

## 八、无头环境部署：Linux Systemd、Docker 与自定义 `.srs` 规则编译

除了在手机和个人电脑上运行图形端，sing-box 在 Linux 服务器、NAS 容器与家庭软路由上同样表现优异。它的单文件二进制体积紧凑，且提供了完整的命令行工具链。

### 8.1 官方命令行工具链的高频实用指令

在终端安装 `sing-box` 二进制文件后，有四条指令在日常维护 JSON 配置时极为实用：
1. **静态语法与废弃字段预检**：
   `sing-box check -c /etc/sing-box/config.json`
   在重启服务前运行该指令，核心会在不启动网络监听的情况下，逐行验证 JSON 语法、字段类型以及是否存在当前版本即将废弃的旧语法（如旧版 `dns-out`）。
2. **标准格式化排版**：
   `sing-box format -w -c /etc/sing-box/config.json`
   自动将手改后缩进凌乱的 JSON 文件重新按标准 2 空格缩进并排序对齐，避免因多余逗号或括号不匹配引发的解析中断。
3. **编译个人专属 `.srs` 二进制规则集**：
   如果你有一些公司内网域名、私有服务域名或特殊分流需求，可以编写一个极简的规则源文件 `my-rules.json`（使用 `version: 2` 规范声明 `domain_suffix` 与 `ip_cidr`），然后运行：
   `sing-box rule-set compile my-rules.json -o my-rules.srs`
   编译生成的 `.srs` 二进制文件体积通常只有几 KB，加载速度远超纯文本规则，既可以在本地通过 `"type": "local"` 引用，也可以托管在私有仓库中分发给手机端 SFI/SFA。
4. **反编译校验远程 `.srs` 内容**：
   `sing-box rule-set decompile xxx.srs`
   用于将下载到本地的二进制 `.srs` 规则还原成可读的 JSON，方便确认某个社区规则集里到底有没有包含你需要的目标域名。

### 8.2 Linux Systemd 与 Docker Compose 部署要点

在 Debian / Ubuntu 主机上作为系统守护进程运行 sing-box 时，推荐创建 `/etc/systemd/system/sing-box.service`：

```ini
[Unit]
Description=sing-box service
Documentation=https://sing-box.sagernet.org
After=network.target nss-lookup.target

[Service]
CapabilityBoundingSet=CAP_NET_ADMIN CAP_NET_BIND_SERVICE CAP_SYS_PTRACE CAP_DAC_READ_SEARCH
AmbientCapabilities=CAP_NET_ADMIN CAP_NET_BIND_SERVICE CAP_SYS_PTRACE CAP_DAC_READ_SEARCH
ExecStart=/usr/local/bin/sing-box run -c /etc/sing-box/config.json
ExecReload=/bin/kill -HUP $MAINPID
Restart=on-failure
RestartSec=10s
LimitNOFILE=infinity

[Install]
WantedBy=multi-user.target
```

如果是部署在群晖、威联通等 NAS 的 Docker 环境中，同样需要赋予容器宿主机网络命名空间与 TUN 设备权限：

```yaml
services:
  sing-box:
    image: ghcr.io/sagernet/sing-box:latest
    container_name: sing-box
    restart: unless-stopped
    network_mode: host
    cap_add:
      - NET_ADMIN
    devices:
      - /dev/net/tun:/dev/net/tun
    volumes:
      - ./config:/etc/sing-box
      - /etc/localtime:/etc/localtime:ro
    command: run -c /etc/sing-box/config.json
```

与 Mihomo 容器相同，必须只读挂载 `/etc/localtime` 保证容器时间与标准时间完全同步，否则 VMess/Trojan/Reality 节点将因时间偏差握手失败；同时如果 NAS 内存较小（如 1 GB 以下），可在环境变量中补充 `GOMEMLIMIT=128MiB` 约束 Go 垃圾回收阈值。

---

## 九、零转换门槛：Karing 与 Hiddify 客户端导入机场订阅实战

对于不想自己搭建 Sub-Store、也不愿手写 JSON 模板的普通用户，选择内置“多格式订阅翻译器”的 sing-box 衍生客户端是最省心的路径。以下拆解 **Karing** 与 **Hiddify** 两款跨平台开源软件的标准导入流程。

### 9.1 Karing 全平台导入与规则托管

Karing 在界面设计上深度融合了 Clash 的策略组逻辑与 sing-box 的底层高效引擎，同时支持 Windows、macOS、iOS（需外区 App Store）与 Android：
1. **导入订阅**：登录机场用户面板（例如**边缘节点 EdgeNova** 或其他任意主流机场），直接复制面板上的 **Clash 订阅链接** 或 **通用订阅链接**。打开 Karing，进入「添加配置 -> 导入订阅链接」，粘贴链接并填写备注即可。Karing 会在本地离线完成格式解析，自动把节点与地区信息组装成 sing-box 可执行的内部配置，全程无需依赖任何外部公网转换网站。
2. **切换地区与 AI 分流**：在主界面的「节点选择 / 分流」板块，Karing 允许直接针对特定主流服务（如 OpenAI/ChatGPT、Claude、Netflix、YouTube）指定独立的出口分组，避免香港节点导致 AI 报错。
3. **开启分流模式**：确认主界面左下角或顶部的路由模式处于 **「规则模式（Rule）」**（而非全局模式），开启主开关并授权系统创建 VPN 或 TUN 虚拟网卡即可上网。

### 9.2 Hiddify 桌面与移动端快速上手

Hiddify 同样基于 sing-box 内核，覆盖全平台且界面简洁：
1. 在主界面点击右上角或正中央的 **「+ 新建配置文件（New Profile）」**。
2. 若已复制机场订阅链接到剪贴板，直接点击 **「从剪贴板添加（Add from Clipboard）」**，软件会自动拉取节点列表。
3. **关键设置核查**：点击右上角「配置选项（Config Options）」，将「区域（Region）」设为 **中国（China）**，软件会自动启用对应地区的分流规则与直连策略（保证国内网站直连不走机场流量）；在「模式（Service Mode）」中，日常桌面端仅浏览网页可选「系统代理（System Proxy）」，需要接管终端与全机流量时切换为「VPN（TUN 模式）」。

---

## 十、高级出站编排：利用 `detour` 实现链式落地与 Clash API 可视化管控

当使用官方原版 sing-box（CLI、SFM、SFI、SFA）作为主力基础设施时，它的两项隐藏特性能够显著提升生产力和账号安全性。

### 10.1 使用 `detour` 字段搭建“机场专线 + 独享干净 IP”双跳链

在 sing-box 的出站对象中，任意出站（包括 `socks`、`shadowsocks`、`trojan`、`vless`）都支持声明一个 **`detour`** 字段。这个字段的语义非常直观：当前出站的流量不再直接通过本地网卡发往公网，而是先封装进 `detour` 指定的另一个出站标签里。

工程应用场景举例：如果你需要长期管理海外跨境电商店铺、海外企业银行账号或对共享机房 IP 极为敏感的 API 平台，可以自备一台价格低廉但 IP 纯净的海外家庭宽带或冷门 VPS（开启简单的 SOCKS5 或 Shadowsocks 监听），然后将其挂载在机场 IPLC 专线之后：

```json
{
  "outbounds": [
    {
      "type": "socks",
      "tag": "My-Clean-Home-IP",
      "server": "198.51.100.20",
      "server_port": 10808,
      "username": "admin",
      "password": "StrongPassword123",
      "detour": "主力出口"
    }
  ]
}
```

配置完成后，只需在 `route.rules` 中把目标电商平台或风控敏感域名定向路由至 `"outbound": "My-Clean-Home-IP"`。数据包的实际物理路径就是：`本地设备 -> 边缘节点 IPLC 专线（借助专线稳定的跨境传输克服直连海外丢包） -> 你的独享落地小鸡（以专属纯净 IP 身份访问目标网站）`。不仅跨海延迟稳定可控，且彻底隔离了公共节点可能带来的连坐风控风险。

### 10.2 挂载 Zashboard / MetaCubeXD 网页控制台实时管理 sing-box

在第三章的 `experimental.clash_api` 配置中，sing-box 暴露了与 Mihomo 完全兼容的 RESTful API 接口（默认 `127.0.0.1:9090`）。这意味着即便你在 Linux 无头服务器、NAS Docker 容器或 OpenWrt 软路由上运行的是命令行版 sing-box，依然可以打开电脑或手机浏览器，访问托管好的 **Zashboard** 或 **MetaCubeXD** 网页控制台：

1. 在控制台连接页填入 `http://设备局域网IP:9090` 与配置中设定的 `secret` 密钥。
2. 进入「代理（Proxies）」页即可像桌面软件一样手动切换 `selector` 策略组下的具体节点、触发 `urltest` 批量测速。
3. 进入「连接（Connections）」页实时查看当前局域网内每一台设备、每一个域名到底命中了哪一条 `.srs` 规则、走了 `direct` 还是 `主力出口`、以及实时上传下载速率。
4. 进入「日志（Logs）」页观察 `action: sniff` 嗅探还原出的真实 SNI 域名与 `hijack-dns` 处理详情，大幅降低排查分流漏洞的时间成本。

### 10.3 版本迭代兼容检查与配置防丢建议

由于 sing-box 核心迭代速度较快且高度重视架构纯洁性，跨大版本升级（例如从 1.9 升级到 1.11 或 1.12）时，官方通常会在 Release Notes 中列出废弃参数清单（Deprecation Notice）。建议每次更新客户端版本前，先花一分钟扫一眼更新说明；同时把你打磨成熟的 `config.json` 模板、自定义 `.srs` 规则源码与 Sub-Store 配置备份在私有云盘或本地加密目录中。配合全节点 1.0x 倍率的透明专线机场，sing-box 能够为你提供一套跨平台统一、极低内存开销且高度可审计的现代化网络分流底座。

---

## 十一、Sub-Store 转换逻辑与常见协议 JSON 映射核查表

当你决定自己编写或调试 Sub-Store 脚本、或者手写单节点 JSON 调试连通性时，了解五种主流机场协议在 sing-box 中的核心字段映射结构至关重要。机场节点之所以转换后报错，九成以上是因为某个加密套件名称、TLS 指纹或传输路径没有精准对齐。

| 机场协议类型 | sing-box `type` 字段 | 必查核心参数与易错点 |
| :--- | :--- | :--- |
| **Shadowsocks** | `shadowsocks` | `method` 必须为标准加密名（如 `aes-128-gcm`、`aes-256-gcm`、`chacha20-ietf-poly1305` 或 SS-2022 的 `2022-blake3-aes-128-gcm`）；若机场老节点带有 `obfs`（simple-obfs）或 `v2ray-plugin`，需正确映射为 `plugin` 与 `plugin_opts` 字符串 |
| **VMess (V2Ray)** | `vmess` | `uuid` 格式须标准；`security` 推荐设为 `auto`；`alter_id` 现代节点均为 `0`；若传输层使用 WebSocket，必须在 `transport` 对象中声明 `"type": "ws"`、`path` 以及 `headers.Host`（切忌把 Host 漏写导致 CDN 中转返回 400） |
| **Trojan** | `trojan` | 必须包含 `"tls": {"enabled": true, "server_name": "节点SNI域名"}`；若部分机场使用了非标准端口或中转，务必核对 `server`（实际连接的入口 IP/域名）与 `tls.server_name`（证书验证域名）是否分开保留，不可混淆 |
| **VLESS (Vision / Reality)** | `vless` | 开启 XTLS Vision 时必须显式填入 `"flow": "xtls-rprx-vision"`；开启 Reality 时须在 `tls.reality` 中完整写入 `enabled: true`、`public_key` 与 `short_id`，且同步启用 `tls.utls`（`enabled: true`, `fingerprint: "chrome"`），缺少 uTLS 指纹会导致 Reality 握手直接失败 |
| **Hysteria2** | `hysteria2` | 必须开启 `tls`（包含对应 `server_name` 与 `alpn: ["h3"]`）；若机场节点开启了 Salamander 混淆，需映射 `"obfs": {"type": "salamander", "password": "..."}`；如节点端口使用了多端口跳跃（Port Hopping），在 sing-box 新版中可通过 `server_ports` 数组（如 `["20000:30000"]`）替代单一 `server_port` |

### 11.1 针对多机场混合订阅的节点清洗策略

在 Sub-Store 中同时接入一家主力机场（如**边缘节点 EdgeNova**，负责日常全线 IPLC 1.0x 高频业务）与一家备选按量机场时，建议在 Sub-Store 的「操作（Operators）」流水线中固定加入三步清洗动作：
1. **Regex Filter（正则过滤）**：剔除所有包含“剩余流量”“官网”“到期”“重置”“通知”等非代理实体的信息条目，保持 `urltest` 测速组干净无报错。
2. **Script / Flag Prefix（前缀打标）**：在转换输出前自动给不同来源的节点加上 `[EdgeNova]` 或 `[Backup]` 标签，方便在 SFI/SFM 或 Zashboard 面板里一眼识别当前承载流量的供应商。
3. **DNS & Bypass 兜底校验**：每次改动 Sub-Store 模板后，先用电脑终端执行 `curl` 拉取一次生成的链接保存为本地 `test.json`，并用 `sing-box check -c test.json` 跑通静态校验，确认零错误、零废弃警告后，再推送到手机和家庭设备刷新上线。这套“本地校验 -> 统一下发 -> 全端同步”的工程化闭环，正是 sing-box 区别于传统零散客户端的核心优势所在。

---

## 十二、OpenWrt 软路由（HomeProxy）与家庭全屋透明代理实战

在家庭网关场景中，基于 sing-box 内核开发的 OpenWrt 插件 **HomeProxy**（由 ImmortalWrt 团队核心维护）已经成为极受推崇的轻量化方案。相比传统依赖多进程拼接（Xray + ChinaDNS-NG + Dnsmasq）的插件，HomeProxy 直接由单个 `sing-box` 进程统一接管 DNS 分流、防火墙 `nftables` TProxy 转发以及 `.srs` 规则匹配，结构极为干净。

### 12.1 在 OpenWrt 上引入机场订阅的两种方式

1. **直接导入转换后的 sing-box 订阅链接**：在 HomeProxy 控制面板的「节点订阅」中填入机场的通用或转换后链接，HomeProxy 会自动解析出节点并生成底层 JSON 配置。
2. **自定义完整 JSON 挂载**：如果你已经在个人服务器或 Sub-Store 上打磨好了前文介绍的 1.11+ 标准配置模板，也可以在 OpenWrt 中直接以自定义配置模式运行原版 `sing-box` 服务，彻底掌控每一条路由细节。

### 12.2 游戏主机（Switch / PS5）NAT 类型与局域网绕过

在软路由上运行 sing-box 服务于客厅游戏机或电脑联机时，有两个细节直接决定联机体验：
- **保持 UDP 转发与合理 MTU**：游戏联机高度依赖 UDP 会话，在选用的机场套餐中，确认节点支持 UDP 转发（例如**边缘节点 EdgeNova**、**极连云**、**光年梯**等主流专线品牌均支持标准 UDP 转发），同时在路由层不要对游戏主机 IP 启用过于激进的分组切换（应使用固定地区 `selector` 而非频繁跳变的 `urltest`）。
- **防止国内游戏下载跑光流量**：如果家里有人在 Steam、PlayStation Store 或 Xbox 下载动辄上百 GB 的游戏安装包，务必在 `route.rules` 中确认国内 CDN 规则集（`geosite-cn`、`geoip-cn`）排在最前面且包含主流游戏国内加速域名，避免高耗流下载误走机场线路。

---

## 十三、sing-box 进阶路由控制：进程分流、网络并发与 1.11+ 域名解析策略

随着桌面端与移动端的业务越来越复杂，学会利用 sing-box 内置的进程识别、连接复用与新版解析策略，能进一步压榨网络响应速度并减少意外断流。

### 13.1 使用 `process_name` 与 `package_name` 实现精准分应用代理

在桌面端（Windows / macOS / Linux）运行 SFM 或 CLI，或者在 Android 端运行 SFA 时，可以在 `route.rules` 中直接按程序进程名或安卓包名实施分流：

```json
{
  "route": {
    "find_process": true,
    "rules": [
      {
        "process_name": ["steam.exe", "WeChat.exe", "Weixin"],
        "outbound": "direct"
      },
      {
        "package_name": ["com.tencent.mm", "com.eg.android.AlipayGphone"],
        "outbound": "direct"
      }
    ]
  }
}
```

工程注意点：
- **`find_process: true` 仅用于终端本机**：在 Windows、macOS 与 Android 本机客户端开启 `find_process: true` 可以精确捕获本地应用进程名；但如果你把 sing-box 部署在 **Linux 软路由或 Docker 透明网关** 上去代理局域网其他电脑，路由器内核根本看不到局域网另一台手机里的进程名称，此时务必把 `find_process` 设为 `false`，省去无效的系统进程表扫描开销。
- **Android 包名精确排除**：在安卓 SFA 中直接通过图形界面或上述 `package_name` 规则把微信、支付宝、国内各大银行 App 设为 `direct`，能够从根源上防止金融软件检测代理环境弹出安全警告。

### 13.2 新版 1.11+ `action: resolve` 与 `domain_resolver` 解析规范

在旧版 sing-box（1.10 及以前）中，用户习惯在每个出站对象或规则里写 `"domain_strategy": "ipv4_only"` 来避免 IPv6 握手卡顿。而在 sing-box 1.11+ 与 1.12 系列版本中，官方引入了更加清晰的路由解析机制：
- **全局默认解析器声明**：在 `route` 区块中声明 `"default_domain_resolver": "dns_direct"`，即可替代早期分散在各个直连或机场出站中的繁琐解析参数，专门负责在需要发起底层 TCP/UDP 拨号时把域名迅速转为 IP。
- **主动在路由管线中触发解析（`action: resolve`）**：如果在某个特定规则场景下（例如需要结合 `geoip-cn` 对目标真实 IP 做归属地判断，或针对特定客户端禁用 Fake-IP 必须返回真实 IP），可以在 `route.rules` 的 `hijack-dns` 之后插入一条 `{"domain_suffix": ["example.com"], "action": "resolve", "strategy": "ipv4_only"}`。这样数据包在到达后续 IP 规则前就会先完成纯 IPv4 的真实域名解析，彻底杜绝双栈环境下的连接超时。

### 13.3 拨号层超时与并发保护

如果你使用的是长连接稳定性要求极高的节点（如通过**边缘节点 EdgeNova** 的 IPLC 专线连接海外远程桌面或长时 AI 对话流），可以在出站或拨号选项中保持合理的连接保活配置，同时切勿在移动端开启过高频率的 `urltest` 健康检查（推荐 `interval` 设为 `"10m"` 或 `"15m"`）。这样既能确保节点出现异常时在合理时间内切换，又能避免每分钟后台唤醒手机射频模块造成额外耗电与端口资源浪费。

---

## 十四、sing-box 与系统代理、开发终端及虚拟机的协同边界

在桌面操作系统（Windows / macOS / Linux）上运行 sing-box 时，入站模式既可以是全机接管的 `tun` 虚拟网卡，也可以是仅监听本地端口的 `mixed` 混合代理（甚至在 `tun` 对象中开启 `platform.http_proxy` 自动联动系统代理）。理解这两者在日常桌面工作流中的协同边界，能够减少大量的环境冲突：

1. **只开 `mixed` 端口 vs 开启 `tun` 模式**：如果你平时只在 Chrome/Edge 浏览器里查阅资料、且电脑上同时跑着复杂的企业内网 VPN 或虚拟机桥接网络，只保留 `mixed` 入站配合桌面系统代理是最轻量安全的架构；而当你需要让 WSL2、Docker 容器、Cursor/VS Code 插件、游戏联机端以及终端命令行无感走分流时，启用 `tun` 并配置 `auto_route: true` 与 `ip_is_private: true` 直连规则是最彻底的解法。
2. **避免与浏览器安全 DNS（DoH）及扩展冲突**：在启用 sing-box 的 `tun` + `fakeip` 组合时，务必关闭 Chrome/Edge 设置中的“使用安全 DNS”，同时停用或把浏览器 SwitchyOmega 代理插件设为“系统代理”，确保全部 DNS 与连接请求老老实实进入 sing-box 的路由管线（`sniff -> hijack-dns -> route`）。

---

## 十五、sing-box 生产环境上线前五步核对清单

每次新编写、修改或从 Sub-Store 拉取一份 sing-box JSON 配置文件准备投入主力使用前，建议依次完成以下五步核查：

1. **[ ] 静态预检零报错零警告**：在终端执行 `sing-box check -c config.json`，确认没有任何 `deprecated` 废弃字段提示（例如已全面改用 `action: sniff` 与 `action: hijack-dns`）。
2. **[ ] 规则集 CDN 可达性验证**：确认 `route.rule_set` 中引用的 `.srs` 托管地址在当前网络下可顺畅拉取，且 `download_detour` 未形成“既要直连下载又要依赖未建立的代理”的死锁。
3. **[ ] 节点解析防死循环**：确认 `dns.rules` 顶部已配置 `"outbound": "any", "server": "dns_direct"`，确保节点入口域名始终由国内直连 DNS 解析。
4. **[ ] 局域网与私有网段放行**：确认 `route.rules` 前部包含 `{"ip_is_private": true, "outbound": "direct"}`，防止内网 NAS、路由器后台与局域网打印服务失联。
5. **[ ] AI 服务节点隔离**：确认 OpenAI、Claude、Gemini 相关 `.srs` 规则集或域名后缀已指向日本、新加坡或美国节点分组，避开受限地区 IP。

只要守住这五条工程底线，sing-box 就能以极低的系统资源占用，在你的所有电脑、手机与路由器之间构建起高度一致且长期免维护的网络基础设施。

### 15.1 从零建立多端配置备份与加密存储规范

由于 sing-box 的核心配置完全集中在一份结构清晰的 JSON 文件（或 Sub-Store 模板）中，跨设备迁移极度简单，但也意味着一旦文件丢失或其中的机场节点明文泄露会造成较大麻烦。建议在个人加密云盘或私有 Git 仓库中为不同终端建立清晰目录（例如分别存放面向桌面 SFM、移动端 SFI/SFA 与软路由网关的模板），但**绝不要把包含真实机场订阅 URL Token 或明文节点密码的完整配置上传到任何公开代码托管平台**。日常更新维护时，只需修改统一的模板规则源并通过本地预检命令确认无误，即可同时惠及名下所有设备，实现真正现代化的统一网络管理体验。

---

## 十六、从 Mihomo / Clash 体系平滑迁移至 sing-box 的工程对照指南

许多用户习惯了 Mihomo 的 YAML 语法，在向 sing-box 迁移时容易因为思维定式而配置出错。对照以下四项核心行为差异，可以大幅缩短过渡适应期：

1. **分流规则顺序与默认兜底差异**：Mihomo 的 `MATCH,Proxy` 必须写在 `rules:` 数组的最后一行；而 sing-box 的兜底出站是通过 `route.final` 顶级字段声明的，不需要也不应该在 `route.rules` 末尾再写一条无条件的匹配规则。同时，sing-box 1.11+ 的 `action: sniff` 与 `action: hijack-dns` 必须放在 `route.rules` 最顶端，千万不要挪到 `geoip-cn` 之后，否则嗅探和 DNS 劫持将全部失效。
2. **规则集二进制格式不可混用**：Mihomo 使用的是 `.mrs` 二进制格式，而 sing-box 专用的是 `.srs` 二进制格式，两者内部数据结构完全不互通。切勿把 MetaCubeX 仓库下的 `.mrs` 链接直接填进 sing-box 的 `rule_set.url` 中；sing-box 必须引用 `SagerNet/sing-geosite` 与 `SagerNet/sing-geoip` 仓库（或兼容的 `.srs` 构建源）发布的文件。
3. **DNS 防死锁机制写法不同**：Mihomo 专门提供了一个独立的 `proxy-server-nameserver` 字段来解析机场节点的入口域名；而 sing-box 则是通过在 `dns.rules` 最顶部放置一条 `{"outbound": "any", "server": "dns_direct"}` 规则来实现完全等价的防死锁效果。迁移配置时务必核对这条规则位于 `fakeip` 规则之前。
4. **机场品牌无缝衔接**：只要你选用的机场品牌本身协议标准、信息透明（例如全站唯一重点主推品牌**边缘节点 EdgeNova** 提供的全线 IPLC V2Ray/Trojan/Shadowsocks 1.0x 倍率节点，或者支持 VLESS/Hysteria2 的**光年梯 Lightyear**），无论是跑在 Mihomo 还是跑在 sing-box 上，底层的跨境传输表现完全一致，差异仅在于本地客户端的功耗、内存占用与规则集加载效率。

---

## 十七、sing-box 日常流量审计与多品牌成本精算实战

在全平台切入 sing-box 生态后，依托 `.srs` 二进制规则集的高精度拦截能力与 `experimental.clash_api` 提供的实时连接面板，用户能够清晰掌握每一兆字节流量的物理去向。日常建议结合以下两项标准建立长期稳定的流量运维闭环：

1. **避免非预期进程偷跑配额**：每周在 Zashboard 控制台的「连接」页按流量降序查看一次历史连接记录，确认国内云盘、系统大版本更新包及国内流媒体 App 均老老实实命中 `direct` 出站。如果发现某款新装软件或小众工具落入了 `route.final` 默认出口，立即在路由规则中为其补充 `process_name` 或 `domain_suffix` 直连条目。
2. **匹配透明计费套餐降低固定支出**：以全站唯一重点主推品牌**边缘节点 (EdgeNova)** 为例，其全节点统一 **1.0x 倍率**且支持不限同时在线设备数（第三方参考），极界·标准套餐月付 ¥22（参考 8 折码 `xk808` 折后 ¥17.6，含 120 GB/月）足够支撑一台手机运行 SFI、一台 Mac 运行 SFM 与家里软路由同步运行；若是低频备用需求，也可搭配其 **200 GB 不限时一次性流量包**或限时年付 ¥89 档位，做到性能与预算的双重可控。
