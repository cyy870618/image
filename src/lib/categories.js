// 图标功能分类：根据项目名/备注推断分类，供后台筛选与机器人分类浏览使用
// 纯 JS，无外部依赖，兼容 Cloudflare Edge Runtime

export const CATEGORIES = [
  '网盘存储',
  'NAS 容器',
  'PT 站点',
  '影音媒体',
  '下载工具',
  '开发工具',
  '安全网络',
  '社交通讯',
  'AI 效率',
  '智能家居',
  '系统工具',
  '其他',
];

// 精确优先覆盖（避免通用词误判）
const EXACT = {
  'mt': '社交通讯',
  'mt-photos': '社交通讯',
  'telegram': '社交通讯',
  'qinglong': '开发工具',
  'synology': 'NAS 容器',
  'synology-dsm': 'NAS 容器',
  'synology-photo': '影音媒体',
  'synology-video': '影音媒体',
  'synology-audio': '影音媒体',
  'synology-cam': '智能家居',
  'synology-surveillance-station': '智能家居',
  'synology-cloud': '网盘存储',
  'synology-file': '网盘存储',
  'synology-note': 'AI 效率',
  'synology-router': '安全网络',
  'synololgy-chat': '社交通讯',
  'synology-finder': 'NAS 容器',
  '1panel': 'NAS 容器',
  'casaos': 'NAS 容器',
  'zimaos': 'NAS 容器',
  'feiniu-fnos': 'NAS 容器',
  'terra-master': 'NAS 容器',
  'truenas': 'NAS 容器',
  'pve': 'NAS 容器',
  'openwrt': '安全网络',
  'ikuai': '安全网络',
  'chrome': '开发工具',
  'edge': '开发工具',
  'firefox': '开发工具',
  'google': '开发工具',
  'baidu': 'AI 效率',
  'disk': '网盘存储',
  'folder': '网盘存储',
  'cloudflare': '安全网络',
  'homepage': '系统工具',
  'homarr': '系统工具',
  'heimdall': '系统工具',
  'homer': '系统工具',
  'fenrus': '系统工具',
  'mafl': '系统工具',
  'hd-icons': '开发工具',
  'https://img.ouyang.cc.cd/': '其他',
  'TelegramBot': '其他',
  // 其余常见自托管服务精确归类
  'apache': '开发工具', 'aws': '开发工具', 'azure': '开发工具', 'gcore': '开发工具',
  'chandao': '开发工具', 'youtrack': '开发工具', 'sonatype': '开发工具',
  'tortoise-svn': '开发工具', 'atuin': '开发工具', 'ktor': '开发工具',
  'bracket': '开发工具', 'open-metadata': '开发工具', 'dnf': '开发工具',
  'pydiocells': '开发工具', 'flaresolverr': '开发工具', 'mind-wendel': '开发工具',
  'redia': '开发工具', 'redleaves': 'PT 站点', 'vertex': '开发工具',
  'virola': '开发工具', 'orion-visor': '开发工具', 'byte-base': '开发工具',
  'byte-muse': '开发工具', 'dweebui': '开发工具', 'aqua': '开发工具',
  'documize': 'AI 效率', 'mautic': 'AI 效率', 'linkace': 'AI 效率',
  'news-now': 'AI 效率', 'upilot': 'AI 效率', 'moodle': 'AI 效率',
  'fmd-server': 'AI 效率', 'ob': 'AI 效率',
  'krusader': '网盘存储', 'mini-serve': '网盘存储', 'dumb-assets': '网盘存储',
  'nut': '系统工具', 'nezha': '系统工具', 'scrutiny': '系统工具',
  'cadvisor': '系统工具', 'kener': '系统工具', 'cbs': '系统工具',
  'metube': '影音媒体', 'kplayer': '影音媒体', 'mps': 'PT 站点',
  'claper': '影音媒体', 'channel-watch': '影音媒体', 'jelu': '影音媒体',
  'mgm-plus': '影音媒体', 'maloja': '影音媒体', 'arcane': '影音媒体',
  'the-lounge': '影音媒体', 'grimoire': '影音媒体', 'sd': '影音媒体',
  'frds': 'PT 站点', 'msm': 'PT 站点', 'ptools': 'PT 站点', 'iyuu': 'PT 站点',
  'pt-helper': 'PT 站点', 'chd': 'PT 站点', 'chdbits': 'PT 站点',
  'peanut': '安全网络', 'orb-net': '安全网络',
  'slash': '安全网络',
  'amc': '智能家居', 'amc-plus': '智能家居', 'mdc-ng': '智能家居',
  'mdc-x': '智能家居', 'metacube-xd': '智能家居', 'mini-flux': '智能家居',
  'amc-control': '智能家居', 'willow': '智能家居',
  'metatube': '影音媒体', 'wizarr': '影音媒体',
  'impala': '开发工具', 'libreddit': '社交通讯',
};

// 按优先级排列：先匹配到即返回
const RULES = [
  ['PT 站点', [
    'pt站', 'ptsite', 'chdbits', 'm-team', 'mteam', 'pt-helper', 'ptools',
    'iyuu', 'redleaves', 'hdhome', 'hdchina', 'hdsky', 'hddolby', 'ourbits',
    'pter', 'hdpt', 'hdarea', 'pt-pt', 'pt_hd',
  ]],
  ['NAS 容器', [
    'docker', 'portainer', 'dockge', 'dpanel', 'whaledeck', 'watchtower',
    'dozzle', 'compose', 'container', 'kubernetes', 'helm', 'podman', 'k8s',
    'synology', 'truenas', 'casaos', 'zimaos', 'feiniu-fnos', 'terra-master',
    '1panel', 'pve', 'vmware', 'proxmox', 'unraid', 'openmediavault', 'dsm',
    'nas', 'cluster', 'registry', 'swarm',
  ]],
  ['社交通讯', [
    'telegram', 'mt-photos', 'discord', 'slack', 'mattermost', 'zulip', 'element', 'wecom',
    'feishu', 'vocechat', 'team-speak', 'microtalk', 'mastodon', 'telegram', 'qq', 'wechat',
    'signal', 'ferdi', 'bark', 'chanify', 'ntfy', 'pushplus', 'thunderbird', 'mail',
  ]],
  ['下载工具', [
    'aria2', 'qbittorrent', 'qbitmanage', 'transmission', 'biglybt', 'amule', 'flood',
    'gopeed', 'motrix', 'autobrr', 'jackett', 'prowlarr', 'sonarr', 'radarr', 'lidarr',
    'readarr', 'bazarr', 'whisparr', 'huntarr', 'requestrr', 'pulsarr', 'recommendarr',
    'flexget', 'ani-rss', 'fresh-rss', 'rsshub', 'kubespider', 'pt-helper', 'ptools',
    'iyuu', 'rss', 'download', 'torrent', 'magnet', 'youtube-dl', 'yt-dlp',
  ]],
  ['影音媒体', [
    'plex', 'emby', 'jellyfin', 'kodi', 'apple-tv', 'google-tv', 'netflix', 'disney-plus',
    'hbo-max', 'paramount-plus', 'prime-video', 'hulu', 'bilibili', 'bililive', 'youtube',
    'spotify', 'navidrome', 'netease-music', 'musicn', 'yes-play-music', 'unlock-music',
    'roon', 'koel', 'feishin', 'melody', 'audiobook', 'calibre', 'komga', 'smanga',
    'koodo-reader', 'leelaa-reader', 'foliate', 'iptv', 'tv-helper', 'movie-pilot',
    'movie-robot', 'ombi', 'overseerr', 'jellyseerr', 'trakt', 'subplayer', 'splayer',
    'mkv-tool', 'handbrake', 'convertx', 'musictag', 'metube', 'meta-tube', 'ariang',
    'chinese-sub', 'cine', 'cinema', 'media', 'photo-view', 'photo-prism', 'photo-structure',
    'home-gallery', 'chevereto', 'feiniu-photo', 'feiniu-media', 'synctv', 'smart-strm',
    'onestrm', 'xstrm', 'stream', 'music', 'audio', 'video', 'tv', 'anime', 'bangumi',
    'comic', 'manga', 'reader', 'book', 'odyssey', 'roks',
  ]],
  ['网盘存储', [
    'drive', 'alist', 'openlist', 'cloudreve', 'nextcloud', 'owncloud', 'seafile',
    'minio', 's3', 'b2cloud', 'onedrive', 'pikpak', 'terabox', 'lanzouyun', 'zfile',
    'webdav', 'file-browser', 'filebrowser', 'filerun', 'filerise', 'pingvin', 'docspell',
    'paperless', 'duplicati', 'kopia', 'backrest', 'rclone', 'iceberg', 'lakekeeper',
    'ao-space', 'jmalcloud', 'cloudcmd', 'cloudsaver', 'clouddrive2', 'cookie-cloud',
    'mobile-drive', 'verysync', 'syncthing', 'auto-symlink', 'hlink', 'mover', 'immich',
    'photo', 'clouddrive', 'cloud-media-sync', 'snap2html', 'zspace', 'nas', '115',
    '123', '189', 'sync', 'backup', 'storage', 'cloud', 'file', 'filer', 'directory',
  ]],
  ['安全网络', [
    'adguard', 'pihole', 'smartdns', 'mosdns', 'nginx', 'caddy', 'traefik', 'openvpn',
    'wireguard', 'zerotier', 'easytier', 'tailscale', 'clash', 'flclash', 'mihomo',
    'hiddify', 'v2raya', 'v2ray', 'xray', 'dae', 'frp', 'nps', 'pangolin', 'authelia',
    'authentik', 'oauth2proxy', '2fauth', '2fas', 'bitwarden', 'passbolt', 'passky',
    'enpass', 'team-pass', 'acunetix', 'tenable', 'clamav', 'fail2ban', 'certimate',
    'kutt', 'dnschecker', 'itdog', 'librespeed', 'speedtest', 'firewall', 'dns', 'proxy',
    'vpn', 'router', 'smartdns', 'ipw-cn', 'asus-router', 'routeros', 'cisco', 'peer',
    'snapdrop', 'remote', 'remotely', 'rustdesk', 'guacamole', 'vnc', 'sshwifty',
    'next-terminal', 'nexterm', 'nxshell', 'termix', 'jumpserver', 'one-kvm', 'kvm',
  ]],
  ['AI 效率', [
    'chatgpt', 'claude', 'gemini', 'ollama', 'open-webui', 'doubao', 'wenxin-yiyan',
    'yuanbao', 'zhipu-qingyan', 'bard', 'new-api', 'hypermind', 'notion', 'obsidian',
    'joplin', 'affine', 'appflowy', 'docmost', 'outline', 'wikijs', 'mediawiki',
    'bookstack', 'blinko', 'memos', 'flatnotes', 'trilium', 'anytype', 'teable',
    'baserow', 'directus', 'metabase', 'mathesar', 'notabase', 'notemark', 'notenregal',
    'notesnooks', 'notesnook', 'mimiri-notes', 'wiznote', 'feather-wiki', 'kdocs',
    'onlyoffice', 'office', 'microsoft-365', 'cal-com', 'leantime', 'planka', 'wekan',
    'dootask', 'task', 'todo', 'invoice-ninja', 'heyform', 'lime-survey', 'drawio',
    'excalidraw', 'focal-board', 'team-mapper', 'rxresume', 'shiori', 'hoarder',
    'omnivore', 'readeck', 'readwise', 'actual', 'docs', 'note', 'wiki', 'ai', 'gpt',
  ]],
  ['智能家居', [
    'home-assistant', 'homebridge', 'iobroker', 'zigbee-mqtt', 'mqtt', 'emqx',
    'frigate', 'cooler-control', 'traccar', 'tesla-mate', 'mi-wifi', 'openhab',
    'esphome', 'tasmota', 'homebox', 'good-gym', 'weight-tracker', 'mere-medical',
    'smart', 'iot', 'sensor',
  ]],
  ['开发工具', [
    'docker', 'portainer', 'dockge', 'dpanel', 'whaledeck', 'watchtower', 'dozzle',
    'compose', 'docker-registry', 'kubernetes', 'helm', 'jenkins', 'gitea', 'gitlab',
    'github', 'gitee', 'forgejo', 'git', 'vscode', 'vscodium', 'code-server',
    'code-with-me', 'clion', 'goland', 'pycharm', 'phpstorm', 'intellij-idea',
    'datagrip', 'datalore', 'dataspell', 'rubymine', 'rustrover', 'dotcover',
    'dotmemory', 'dotpeek', 'dottrace', 'resharper', 'writerside', 'fleet', 'kotlin',
    'python', 'anaconda', 'jupyter', 'node-red', 'n8n', 'airflow', 'hadoop', 'flink',
    'hive', 'doris', 'spark', 'mariadb', 'mysql', 'postgresql', 'mongodb', 'redis',
    'memcached', 'couchdb', 'elastic-search', 'influxdb', 'adminer', 'phpmy-admin',
    'grafana', 'prometheus', 'check-mk', 'gatus', 'glances', 'beszel', 'dashdot',
    '1panel', 'devops', 'terraform', 'opentofu', 'semaphore', 'ansible', 'vagrant',
    'chrome', 'firefox', 'edge', 'code', 'db', 'sql', 'database', 'php', 'java',
    'go', 'rust', 'scala', 'perl', 'compiler', 'ide', 'ci', 'cd', 'build',
    'wordpress', 'halo', 'hexo', 'docusaurus', 'overleaf', 'read-the-docs',
    'cyberchef', 'drawdb', 'composerize', 'compose-craft', 'container', 'k8s',
    'hadoop', 'bigdata', 'selectdb', 'manticore', 'meili-search', 'pgvecto',
    'couch', 'databasus', 'pg', 'atom', 'vs', 'xcode', 'flutter', 'uni-app',
  ]],
  ['系统工具', [
    'windows', 'macos', 'ubuntu', 'centos', 'redhat', 'rocky', 'arch', 'debian',
    'synology', 'truenas', 'casaos', 'zimaos', 'feiniu-fnos', 'terra-master', 'pve',
    'vmware', 'proxmox', 'time-machine', 'homepage', 'homarr', 'heimdall', 'homer',
    'fenrus', 'mafl', 'dashboard', 'cloud-beaver', 'glances', 'netdata', 'nvidia',
    'nssm', 'system', 'os', 'linux', 'kernel', 'boot', 'disk', 'ssd', 'hardware',
    'hd-icons', 'theme-engine', 'icon', 'font', 'shell', 'terminal', 'ssh',
  ]],
];

export function categoryOf(name) {
  const raw = String(name || '').trim();
  if (!raw) return '其他';
  const lower = raw.toLowerCase();

  // 备注是链接/IP 等非名称内容时归入其他
  if (/^https?:\/\//i.test(raw) || /^\d+\.\d+\.\d+\.\d+$/.test(raw) || raw === 'TelegramBot' || raw === 'Referer') {
    return '其他';
  }
  if (EXACT[lower] || EXACT[raw]) return EXACT[lower] || EXACT[raw];

  for (const [category, keywords] of RULES) {
    for (const kw of keywords) {
      if (lower.includes(kw)) return category;
    }
  }
  return '其他';
}
