# 第三方组件

| 组件 | 用途 | 版本 | 许可证 | 原文 |
|---|---|---|---|---|
| [Hanzi Writer](https://github.com/chanind/hanzi-writer) | 手写汉字批改与笔顺动画（`app/hw.js`） | 3.7.3 | MIT | `licenses/hanzi-writer-MIT.txt` |
| [霞鹜文楷 LXGW WenKai](https://github.com/lxgw/LxgwWenKai)（网页分块版 [lxgw-wenkai-webfont](https://github.com/chawyehsu/lxgw-wenkai-webfont)） | 标题和按钮字体（`app/fonts/`，Bold 字重，去掉了表情符号范围） | 1.7.0 | SIL Open Font License 1.1 | `licenses/LXGW-WenKai-OFL.txt` |
| [hanzi-writer-data](https://github.com/chanind/hanzi-writer-data)（数据来自 [Make Me a Hanzi](https://github.com/skishore/makemeahanzi)，源自文鼎科技字体） | 汉字笔画数据（`app/chars.json`，只取了用到的 297 个字，用 `tools/build-chars.py` 生成） | 2.0.1 | Arphic Public License | `licenses/hanzi-writer-data-ARPHICPL.txt` |
| [supabase-js](https://github.com/supabase/supabase-js) | 账号和排行榜（`app/vendor/supabase.js`，只在开通后加载） | 2.119.2 | MIT | `licenses/supabase-js-MIT.txt` |

`app/chars.json` 是从 hanzi-writer-data 中提取的子集，按 Arphic Public License 的条款再分发。
