---
slug: "sing-box-linux"
title: "sing-box Linux 实战教程：JSON 架构编排、SRS 规则集与 TUN 透明网关"
summary: "面向 Linux 服务器与工作站，讲解 sing-box 官方安装、systemd 权限隔离、现代 JSON 路由/DNS 编排、VLESS Reality 参数及 TUN 与 TProxy 部署。"
os: "linux"
clientName: "sing-box"
coreEngine: "sing-box"
supportsTun: true
publishedAt: "2026-12-17"
tags: ["Linux", "sing-box", "JSON", "TUN", "VLESS"]
relatedServiceIds: ["shandianshu", "shenxing", "huanqiuti"]
---

如果你在 Linux 上追求极致的内存控制、严谨的声明式路由图谱以及一套内核通吃客户端与服务端，那么用 Go 语言从零重构的通用代理平台 `sing-box` 几乎是目前最受工程师推崇的工具之一。与依赖 YAML 层层缩进和隐式默认值的传统方案不同，`sing-box` 采用高度结构化的 JSON 配置体系，将入站监听（`inbounds`）、出站协议（`outbounds`）、域名解析（`dns`）与流量路由（`route`）彻底解耦。这套设计虽然初看门坎略高，却能把每一次数据包流转清晰地摆在台面上，尤其适合在 Debian、Ubuntu 或 Arch Linux 上构建长期无人值守的网络服务。

## 官方渠道下载与版本迭代注意

获取 `sing-box` 时请认准官方 GitHub Releases 仓库或官方文档提供的 APT/DEB、RPM 软件源。对于 Ubuntu/Debian 用户，通过官方源安装可以直接由包管理器顺带创建好标准的 `/etc/sing-box/` 配置目录与 `sing-box.service` 守护脚本，比手工搬运二进制文件更加省心；若选择手动部署单文件二进制，则需先核对系统 CPU 架构（如 `linux-amd64` 或 `linux-arm64`）并比对发布页校验和。

需要特别留心的是，`sing-box` 在 `1.10` 至 `1.11` 之后经历了一轮大刀阔斧的架构清理：旧版的 `geosite.db` / `geoip.db` 逐渐被体积更小、加载更快的 `.srs`（sing-box rule-set）二进制规则集取代，同时部分过时的出站 DNS 劫持写法也已标记弃用。编写配置前，务必执行 `sing-box version` 确认当前发行版的准确版本号，对照同版本的官方文档语法。

## 安装步骤与 systemd 隔离部署

在常见的 Debian 系发行版上，可以直接使用官方打包的 `.deb` 安装包完成系统集成，或自行注册受控的系统服务：

```bash
# 安装官方包或校验版本
sudo dpkg -i sing-box_*_linux_amd64.deb
sing-box version
```

如果你采用自建 systemd 单元，建议启用独立非特权用户并仅授予网络栈必需的内核能力位，避免整个代理进程拥有完整的超级用户权限。这种方式既能满足创建虚拟网卡、绑定受限端口的底层需求，又能把潜在的配置文件解析漏洞风险隔离在最小权限沙盒之内，特别适合需要长期稳定运行在后台的生产环境与家庭软路由主机：

```ini
# /etc/systemd/system/sing-box.service
[Unit]
Description=sing-box service
Documentation=https://sing-box.sagernet.org
After=network.target nss-lookup.target

[Service]
CapabilityBoundingSet=CAP_NET_ADMIN CAP_NET_BIND_SERVICE CAP_NET_RAW
AmbientCapabilities=CAP_NET_ADMIN CAP_NET_BIND_SERVICE CAP_NET_RAW
ExecStart=/usr/local/bin/sing-box run -c /etc/sing-box/config.json
ExecReload=/bin/kill -HUP $MAINPID
Restart=on-failure
RestartSec=10s

[Install]
WantedBy=multi-user.target
```

配置写好之后，千万不要直接重启服务，先使用内核内置的语法检校命令验证结构；因为 JSON 格式对末尾多余逗号或缺失引号极为敏感，任何微小的语法错误都会造成进程重启中断甚至导致远程主机失联：

```bash
sudo sing-box check -c /etc/sing-box/config.json
```

只有终端返回无报错，再执行 `sudo systemctl enable --now sing-box` 让进程正式生效。

## 核心基础配置结构拆解

一份规范的 `/etc/sing-box/config.json` 通常包含五个顶层模块：`log`、`dns`、`inbounds`、`outbounds` 和 `route`。为了便于在无显示器 Linux 主机上查看连接与切换节点，通常会顺带开启 `experimental.clash_api` 模块，以便通过本地浏览器访问兼容的 Web 面板（例如 `metacubexd` 或 `zashboard`）：

```json
{
  "log": {
    "level": "warn",
    "timestamp": true
  },
  "experimental": {
    "clash_api": {
      "external_controller": "127.0.0.1:9090",
      "secret": "请替换为强随机密钥"
    }
  }
}
```

把管理接口监听在回环地址 `127.0.0.1` 是最基础的防线；如需从局域网笔记本远程查看状态，推荐通过 SSH 隧道转发端口，而不要轻易把管理接口暴露到公共网段。

## 订阅获取与配置同步方案

与图形客户端“粘贴一条订阅地址就能自动刷新”不同，原生的 `sing-box` 内核自身并不内置定时拉取远端机场订阅的模块（也即不直接提供类似 Clash 的远端 provider 自动轮询字段）。在 Linux 上接入机场服务时，一般采取以下两种工程做法：

1. **直接拉取机场提供的 sing-box 专用订阅格式**：部分机场后台会直接输出完整的 JSON 配置模板，只需用 `curl` 定期下载并覆盖校验即可。
2. **借助开源订阅转换器本地生成**：如果机场仅提供通用节点链接，可先在本地容器或桌面环境通过成熟转换工具生成标准 `outbounds` 节点数组，再拼入自己维护的 `dns` 与 `route` 主模板。

在挑选可用于测试的 VLESS 专线订阅来源时，你可以查阅[闪电鼠技术档案](/services/shandianshu)或对照[闪电鼠独立评测](/reviews/shandianshu)核实基础参数；若确定需要拉取测试订阅，经由[`/go/shandianshu`](/go/shandianshu)前往注册并输入优惠码 `sd88` 核验适用折扣后，将后台导出的节点信息填入本地 JSON 模板的 `outbounds` 数组中即可。

## 节点分组与策略调度

在 `sing-box` 中，所有可用节点与策略控制全部抽象为 `outbounds` 数组里的对象。日常会把机场节点归拢进一个 `selector` 类型（手动切换组）或 `urltest` 类型（自动测活优选组）的出站中：

```json
{
  "type": "selector",
  "tag": "Proxy",
  "outbounds": ["Auto-Select", "节点标签A", "节点标签B"],
  "default": "Auto-Select"
}
```

借助这样的扁平引用结构，当需要临时将某台设备切换到特定国家节点时，只需在 Clash API 面板点击 `Proxy` 分组下的对应标签即可实时生效，无需修改和重启后台服务。

## VLESS 与 Reality 协议参数规范

`sing-box` 对 **VLESS** 与 **Reality** 的原生支持相当彻底。要在出站对象中正确描述一条 VLESS + Reality 线路，必须完整填入服务器地址、端口、`uuid`、`flow` 流控标识以及 `tls.reality` 公钥对：

```json
{
  "type": "vless",
  "tag": "节点标签A",
  "server": "example.node.domain",
  "server_port": 443,
  "uuid": "00000000-0000-0000-0000-000000000000",
  "flow": "xtls-rprx-vision",
  "tls": {
    "enabled": true,
    "server_name": "伪装SNI域名",
    "utls": {
      "enabled": true,
      "fingerprint": "chrome"
    },
    "reality": {
      "enabled": true,
      "public_key": "服务端公钥",
      "short_id": "短识别码"
    }
  }
}
```

注意 `utls` 指纹仿真字段在这里至关重要：Reality 握手需要客户端模拟主流浏览器的 TLS ClientHello 指纹特征，漏写或与服务端要求不匹配均会导致握手直接中断。

## 现代路由规则与 SRS 规则集

新版 `sing-box` 在 `route` 模块中全面采用二进制 `.srs` 规则集（`rule_set`）替代了过去笨重的全量文本规则与传统数据库。例如，可以将国内常见域名集与国内 IP 段定义为两个远程或本地 `.srs` 规则源，在 `route.rules` 中先拦截 `action: "sniff"`（协议嗅探）与 `protocol: "dns"`（内部 DNS 劫持动作），接着放行私有局域网 IP 与境内规则至 `direct` 出站，未命中的其余国际流量则统一交由 `Proxy` 策略组处理。这种“先嗅探分流、国内直连、海外兜底”的规则链既节省内存又大幅压缩启动时间。

## 精细化 DNS 防泄漏设计

在 `sing-box` 中，DNS 模块与路由模块是深度协同的。通常在 `dns.servers` 里至少配置两类上游：一个指向国内稳定加密 DNS（如阿里或腾讯 DoH）用于解析直连域名和机场节点自身域名；另一个通过 `detour: "Proxy"` 指定经由代理隧道发往海外可信 DoH（如 Cloudflare 或 Google DNS）解析境外域名，或在 TUN 环境下直接启用 `fakeip` 地址池拦截虚假 IP：

```json
"dns": {
  "servers": [
    { "tag": "dns_direct", "address": "https://223.5.5.5/dns-query", "detour": "direct" },
    { "tag": "dns_proxy", "address": "https://1.1.1.1/dns-query", "detour": "Proxy" }
  ],
  "rules": [
    { "outbound": "any", "server": "dns_direct" },
    { "rule_set": "geosite-cn", "server": "dns_direct" }
  ],
  "final": "dns_proxy"
}
```

这条 `outbound: "any"` 规则用于接管所有“出站服务器自身域名”的解析，保证代理客户端在连接远端节点之前永远先通过直连通道拿到服务器真实 IP。

## TUN 虚拟网卡与 TProxy 方案对比

得益于内核级支持，`sing-box` 在 Linux 上完美支持 **TUN 模式**。在 `inbounds` 中声明一个 `tun` 入站即可接管整机流量：

```json
{
  "type": "tun",
  "tag": "tun-in",
  "interface_name": "singtun0",
  "address": ["172.19.0.1/30"],
  "auto_route": true,
  "strict_route": true,
  "stack": "mixed"
}
```

开启 `auto_route` 后，内核会自动接管主机路由表，配合 `strict_route` 防止部分系统服务绕道发送恶意直连泄漏；对于仅需代理特定局域网设备的高级旁路由网关，也可以关闭 `tun` 并改用 `tproxy` 入站结合手动 `nftables` 标记规则实现零额外网卡开销的透明转发。

## 故障排查思路与常见报错定位

若部署完毕后流量不通，建议按五步依次排查：首先运行 `sing-box check -c /etc/sing-box/config.json` 确认 JSON 没有任何多余逗号或过时字段；其次使用 `journalctl -u sing-box -f` 实时观察日志输出，区分是 `DNS` 解析超时、`TLS` 证书校验失败还是网络不可达；第三核对 `ip route show table all` 确认 `singtun0` 虚拟网卡是否成功生成并接管路由；第四检查宿主机是否运行着 `systemd-resolved` 或其他占用本地端口与路由规则的 VPN 客户端；第五留意主机系统时钟与标准 UTC 时间是否存在较大偏移，因为现代 Reality 与 TLS 握手会严格校验时间戳有效性。

## 配置文件备份与版本迁移策略

因为 `sing-box` 迭代节奏较快、偶尔会废弃旧字段，强烈建议把 `/etc/sing-box/config.json` 纳入版本控制工具管理。每次升级二进制前，务必先行阅读官方 Changelog 中的 Breaking Changes 段落，并在升级后立刻用 `sing-box check` 检验配置文件，确认无任何弃用警告后再重启 `systemd` 服务。

## sing-box Linux 常见问题

### 为什么订阅链接直接填进 `sing-box` 配置文件会报错无法启动？

因为 `sing-box` 原生定位是通用网络引擎而非专门的“机场客户端外壳”，它不识别标准链接形式的单行订阅 URL。必须由转换工具或脚本先将机场订阅解析为合法的 JSON `outbounds` 节点数组，再加载至 `config.json`。

### 开启 `tun` 入站后，Linux 宿主机本地的 `localhost` 服务访问变慢是怎么回事？

请检查是否在 `route.rules` 中正确放行了回环地址与 `ip_is_private: true` 流量至 `direct` 出站。如果未提前拦截内网网段，局域网连接可能会被误送入 `sniff` 或远程 DNS 流程。

### 在无桌面纯命令行服务器上，`sing-box` 支持哪些节点测速或切换方式？

除了开启 `experimental.clash_api` 并通过 SSH 端口映射在本地浏览器打开 Web 控制面板外，也可配合系统终端里的 `curl` 调用 Clash API 的 REST 接口查看或切换策略组出站。

### 配置文件中的 `strict_route: true` 在双网卡服务器上为什么会导致失联？

`strict_route` 会写入较为严格的策略路由规则防止 DNS 泄漏，但在多网卡、多公网 IP 或同时挂载特定云服务器内网通道的主机上，可能把原本应走第二张物理网卡的管理流量一并截获。此类多网卡场景建议先关闭 `strict_route` 或通过 `route_exclude_address` 明确排除管理网段。
