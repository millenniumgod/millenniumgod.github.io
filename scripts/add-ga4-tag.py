#!/usr/bin/env python3
"""laborcnl.com 모든 HTML <head>에 GA4(gtag.js) 스니펫을 1회 삽입한다.

- 루트 *.html + column/post-*.html 대상
- <meta charset ...> 줄 바로 뒤에 삽입(이미 같은 측정 ID 태그가 있으면 건너뜀)
- 방문자 화면에 조회수를 노출하는 UI는 추가하지 않는다.
"""
import glob
import re
import sys

GA_ID = 'G-VKT1VQYK1P'
MARK = 'googletagmanager.com/gtag/js?id=' + GA_ID

SNIPPET = '''  <!-- Google tag (gtag.js) - GA4 -->
  <script async src="https://www.googletagmanager.com/gtag/js?id={ga}"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){{dataLayer.push(arguments);}}
    gtag('js', new Date());
    gtag('config', '{ga}');
  </script>
'''.format(ga=GA_ID)

CHARSET_RE = re.compile(r'<meta charset=[^>]*>', re.IGNORECASE)


def process(path):
    with open(path, encoding='utf-8') as fh:
        html = fh.read()
    if MARK in html:
        return 'skipped'
    m = CHARSET_RE.search(html)
    if not m:
        return 'no-charset'
    # charset 메타가 포함된 줄의 끝(개행 뒤)에 삽입
    nl = html.find('\n', m.end())
    idx = len(html) if nl == -1 else nl + 1
    html = html[:idx] + SNIPPET + html[idx:]
    with open(path, 'w', encoding='utf-8') as fh:
        fh.write(html)
    return 'inserted'


def main():
    files = sorted(glob.glob('*.html')) + sorted(glob.glob('column/post-*.html'))
    counts = {}
    for path in files:
        r = process(path)
        counts[r] = counts.get(r, 0) + 1
        if r not in ('inserted', 'skipped'):
            print('WARN', r, path, file=sys.stderr)
    print('files:', len(files), counts)
    return 0 if counts.get('no-charset', 0) == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
