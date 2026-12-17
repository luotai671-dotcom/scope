---
slug: "mihomo-core-architecture"
title: "Mihomo 内核架构详解：TUN 虚拟网卡、Fake-IP DNS 管道与 Rule-Set 分流引擎"
summary: "从操作系统网络栈拦截到远端策略组出站，全面梳理 Mihomo（原 Clash.Meta）在规则匹配、域名嗅探、DNS 分流及 VLESS 协议支持上的工程实现。"
topicChannel: "/knowledge"
category: "代理内核"
publishedAt: "2026-12-17"
readingOrder: 7
tags: ["Mihomo", "Clash.Meta", "Fake-IP", "TUN", "分流引擎"]
relatedServiceIds: ["shandianshu", "dalaoyun", "huanqiuti", "yunjiexian"]
---

## 从系统代理到内核级路由器：Mihomo 的定位演变

在桌面端与移动端的跨境网络工具演进史上，早期的代理软件大多只扮演本地 HTTP 或 SOCKS5 监听器的角色，应用程序是否走代理完全取决于系统环境变量或浏览器插件的自觉配合。对于终端命令行工具、Docker 守护进程、系统更新组件以及大量忽略系统代理设置的桌面客户端而言，这种应用层代理模型存在天然的流量盲区。

Mihomo（前身为 Clash.Meta）正是在这一背景下成长起来的现代规则驱动型代理内核。采用 Go 语言编写的 Mihomo 不仅继承了经典 Clash 的声明式 YAML 配置范式与策略组调度模型，还通过深度重构的 TUN 虚拟网卡栈、多级 DNS 路由管道、流量嗅探器（Sniffer）以及原生的 VLESS / Reality / XTLS-Vision 协议支持，将单机设备升级为一台具备细粒度四层与七层决策能力的微型边界路由器。

## 入站监听与流量接管：HTTP/SOCKS 与 TUN Stack 机制

当一台设备开启 Mihomo 时，数据包进入内核的入口主要分为两类：

第一类是传统的 `mixed-port` 混合监听端口，内核在同一 TCP/UDP 端口上通过首字节探测自动区分 HTTP CONNECT 与 SOCKS5 握手协议。这种方式无需提权即可运行，内存开销极低，但只能覆盖主动连接该端口的软件。

第二类则是基于操作系统虚拟网络接口的 **TUN 模式**。开启 `tun.enable: true` 后，Mihomo 会在操作系统中注册一张虚拟网卡（如 Windows 下的 Wintun、macOS/Linux 下的 utun/tun），配合 `auto-route` 自动注入默认路由或细粒度 CIDR 路由表，将所有非本地回环及非直连网段的 IP 数据包统一牵引至虚拟网卡，再由 Mihomo 内核在用户态读取原始 IP 帧并重建连接上下文。

在 TUN 模式下，`stack` 参数决定了如何将虚拟网卡收到的三层 IP 数据包还原为四层 TCP/UDP 流：

- **`system` 栈**：完全依赖宿主机操作系统原生网络协议栈处理 TCP 状态机，吞吐性能高且与宿主机拥塞控制算法一致，但在部分严格防火墙或特定 Windows/Linux 内核环境下可能存在环回路由冲突。
- **`gvisor` 栈**：在用户态运行 Google 开源的 gVisor 网络协议栈（netstack），与宿主机协议栈彻底解耦，兼容性与稳定性极佳，适合容器环境或复杂多网卡拓扑，但高并发下会带来略高的用户态 CPU 与内存开销。
- **`mixed` 栈**：目前桌面客户端（如 Clash Verge Rev、Mihomo Party、FlClash 等）最常推荐的折中模式——对延迟与吞吐敏感的 TCP 流量交由 `system` 栈处理，而容易受系统路由表干扰的 UDP 流量则由 `gvisor` 栈接管，兼顾效率与跨平台稳定性。

## DNS 子系统与 Sniffer 嗅探的协同流水线

在代理分流体系中，DNS 解析往往比实际数据传输更早暴露访问意图，同时也是造成“国内站点误走海外代理”或“海外域名被本地运营商污染”的罪魁祸首。Mihomo 的核心优势之一，在于构建了一套可编程的 DNS 决策管道：

```text
[应用发起请求] -> [本地 DNS 查询] -> [Mihomo DNS Server]
   ├── enhanced-mode: redir-host -> 并发查询 nameserver/fallback -> 匹配 geoip 决定真实 IP
   └── enhanced-mode: fake-ip    -> 立即下发 198.18.0.0/16 保留段虚构 IP -> 保留域名-IP 映射
         ↓
[应用向目标 IP 发起 TCP/UDP 连接] -> [Mihomo Inbound] -> [Sniffer 提取 SNI/Host 补全域名]
         ↓
[Rule Engine 规则引擎] -> [命中规则与策略组] -> [Outbound 拨号器 (VLESS/Reality/Direct)]
```

在 `redir-host` 模式下，客户端必须等待真实 DNS 响应返回后才能继续建立 TCP 连接。为了避免海外域名被本地 DNS 抢答污染，Mihomo 会同时向国内 `nameserver` 与海外 `fallback`（通常配置为 DoH 或 DoT）发起请求，并利用 `fallback-filter` 检查返回 IP 是否属于中国大陆 IP 段（CN GeoIP），若不属于则丢弃本地结果并采纳可信海外解析。这种方式逻辑直观，但首包延迟不可避免地受限于上游 DNS 往返耗时。

而在 `fake-ip` 模式下，当应用程序请求域名解析时，Mihomo 不等待远端查询结果，直接从 `198.18.0.1/16` 保留网段中分配一个虚拟 IP 瞬间返回给系统。应用程序随即带着该虚拟 IP 建立连接，Mihomo 在入站口依据内存中的映射表将其还原为原始域名，交由分流规则直接匹配；只有当规则判定为 `DIRECT` 直连时，内核才会真正使用本地 DNS 解析真实 IP。这一设计不仅消除了海外域名解析的本地等待时间，也彻底杜绝了本地 DNS 泄露风险。

不过，`fake-ip` 并非万能。部分网络游戏、P2P 客户端或硬编码了 IP 直连的应用程序会绕过系统 DNS 直接向真实 IP 发起连接，或者对缓存的旧 IP 反复重试。此时就需要启用 `sniffer` 模块：内核会在 TCP 握手后的首包阶段窥探明文 HTTP `Host` 头或 TLS `ClientHello` 中的 SNI 域名，甚至支持解析 QUIC 初始包内的 SNI，强行将丢失的域名上下文补回规则引擎，并配合 `override-destination` 纠正目标地址，确保规则分流的准确执行。

## MRS 规则集与策略组状态机

随着全球互联网服务域名与 IP 段规模不断膨胀，早期以纯文本逐行加载数万条规则的配置方式，在移动设备上会导致显著的内存占用与启动阻塞。Mihomo 引入了二进制格式的 **MRS（Mihomo Rule Set）** 规则集，通过将域名后缀前缀树（Trie）与 CIDR 基数树预编译为紧凑的二进制文件，使得内核可以在毫秒级完成数万条规则的加载与 O(1)/O(L) 级别的高速匹配。

在匹配流量的流向时，Mihomo 按照自上而下的顺序评估 `DOMAIN-SUFFIX`、`PROCESS-NAME`、`RULE-SET`、`GEOSITE` 与 `GEOIP` 等条件。其中值得工程人员警惕的细节是 **DNS 触发机制**：只要规则序列中出现了 `GEOIP` 或 `IP-CIDR` 类规则（且未附加 `no-resolve` 修饰符），内核在评估到该行时便会被迫对当前域名执行 DNS 解析以获取真实 IP，从而在无意间打断 `fake-ip` 的“延迟解析”优势。因此，标准配置实践要求将 `DOMAIN` / `GEOSITE` 等纯域名规则前置，为纯 IP 规则明确标注 `no-resolve`（如 `GEOIP,CN,DIRECT,no-resolve`），仅在明确需要基于真实落地点分流时才允许解析。

流量命中策略名称后，便进入策略组（`proxy-groups`）状态机进行节点调度。除了手动切换的 `select` 与故障转移的 `fallback`，工程中最常用的 `url-test` 会周期性通过节点向指定探测地址发起轻量化 HTTP HEAD/GET 测试，根据往返耗时自动切换至当前最优节点；而 `load-balance` 则支持基于源/目的散列（`consistent-hashing`）或轮询（`round-robin`）将并发连接分散至多个出站节点。

## 对 VLESS、Reality 与 XTLS-Vision 的兼容适配

早期的 Clash 主线内核曾长期拒绝合并 VLESS 协议，而 Mihomo 的崛起很大程度上正是源于其迅速补齐了现代代理协议矩阵。在 Mihomo 的 `proxies` 配置段中，已完整支持 `type: vless`、`flow: xtls-rprx-vision`、`client-fingerprint`（集成 `uTLS` 模拟主流浏览器指纹）以及 `reality-opts`（配置 `public-key` 与 `short-id`）。

需要指出的是，由于 Mihomo 的软件架构聚焦于灵活的多协议规则路由，其内部对 `xtls-rprx-vision` 的实现虽然遵循相同的状态机填充与解包规范，但在与 Linux 底层深度交互的极端性能调优（如原生 C/Rust 或 Xray-core 深度绑定的某些内核零拷贝特化路径）上，两者实现细节略有差异；对于绝大多数桌面端与移动端用户的日常使用而言，Mihomo 提供的标准 VLESS Reality 能力已足以稳定承载高并发业务。

目前 [机场 Scope](/services/shandianshu) 收录的 23 家服务商均将 VLESS 列为核心支持协议，例如定位在榜首且具备 IEPL + 内网专线架构的[闪电鼠](/services/shandianshu)，其订阅链接可直接导入基于 Mihomo 内核的 Clash Verge Rev、Mihomo Party 或 FlClash 客户端运行。用户在实际部署前，可结合[闪电鼠专线评测档案](/reviews/shandianshu)了解线路特性，并参照[多系统客户端配置教程](/tutorials)完成 `fake-ip` 与 TUN 栈参数的核对，避免因本地 DNS 冲突造成分流失效。

## 常见技术疑问解答（FAQ）

### 开启 Mihomo TUN 模式后，为什么局域网内的 NAS 或打印机无法访问？

这通常是因为私有网段被错误纳入了虚拟网卡接管范围，或者在 `fake-ip` 模式下系统将局域网域名解析成了保留段虚拟地址。排查时应确认配置的规则头部包含 `IP-CIDR,192.168.0.0/16,DIRECT`、`IP-CIDR,10.0.0.0/8,DIRECT` 等内网直连放行规则，并在 `fake-ip-filter` 中加入 `*.local`、`*.lan` 等局域网 mDNS 后缀，必要时检查 `tun.route-exclude-address` 是否已排除了本地子网。

### 开启 `respect-rules: true` 后，DNS 配置为什么偶尔会出现死循环？

`respect-rules` 允许 Mihomo 的 DNS 模块在向外部上游（如海外 DoH 服务器）发起解析请求时也经过规则引擎路由。如果配置不当，导致上游 DoH 服务器域名本身又需要依赖同一条 DNS 规则去解析其 IP，就会形成解析死锁。解决方式是在 `proxy-server-nameserver` 中指定独立、可靠的直连引导 DNS（或直接将 DoH 域名 IP 显式写入 `hosts` / 直连规则）。

### 为什么修改了 YAML 配置文件里的规则顺序，部分正在运行的应用却没有立即生效？

这是代理内核连接状态保持的正常现象。对于已经建立的长连接（例如 WebSocket、实时语音流或保持 Keep-Alive 的下载连接），路由决策仅在连接创建瞬间执行一次，重载配置默认不会强行中断既有活跃 Socket。在调试新规则时，需要通过控制面板（如 Yacd 或 Metacubexd）手动关闭现有活跃连接，使应用重新触发建连与规则匹配。

---

*结语：Mihomo 之所以能成为当前跨平台代理生态的中流砥柱，并非单一协议的功劳，而是其将虚拟网卡接管、零泄漏 DNS 解析流水线与高效二进制规则引擎融为一体的系统级整合能力。掌握数据包在入站、嗅探、DNS 与规则引擎之间的流转顺序，便能定位九成以上的代理疑难杂症。*
