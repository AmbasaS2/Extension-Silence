# Silence Player · Lab (1.0.1-lab.1)

Experimental fork of [SillyTavern/Extension-Silence](https://github.com/SillyTavern/Extension-Silence), by Cohee1207. Original silence audio copyright: henk717. AGPL-3.0; original LICENSE and audio are unchanged.

**Experiment only. No promise of background JavaScript execution, prevention of page reloads, or lower battery use.** iOS may suspend or terminate web content. PiP support depends on browser, operating system and web-app context.

## 한국어

목표: 다른 앱에 갔다 돌아왔을 때 실리태번 재로딩을 줄일 수 있는지, 추가 배터리 소모가 얼마나 되는지 확인하는 실험판입니다.

1. 원본 Silence Player가 설치되어 있다면 기존 재생을 중지하고 비활성화 또는 제거해 주세요. 같은 폴더 이름으로 중복 설치할 수 없습니다. 원본 설치의 로컬 변경이 있다면 먼저 보존해 주세요.
2. 확장 설치 URL: https://github.com/AmbasaS2/Extension-Silence — 기본 브랜치(main)로 설치해 주세요. 이미 이 포크를 설치했다면 확장 관리에서 수동 업데이트 후 새로고침해 주세요.
3. 페이지를 새로고침하고 확장 설정의 Silence Player · Lab을 열어 주세요. 기본 OFF입니다.
4. Audio는 원본 무음 오디오를 재생합니다. PiP Lite는 저해상도 영상을 준비합니다. 영상 재생 후 **PiP 시작**을 직접 눌러 주세요. iOS에서 PiP 버튼이 없거나 전환이 실패하면 미지원일 수 있습니다.
5. 다른 앱으로 이동하거나 PiP 창을 가장자리로 숨겨 시험한 뒤 돌아와 주세요. 사용 후 **OFF**를 눌러 재생을 중지해 주세요. PiP 종료 이벤트를 받으면 재생 리소스를 정리합니다.

| 모드 | 미디어 |
| --- | --- |
| OFF | 추가 미디어 없음 |
| Audio | 원본 silence.m4a (변경 없음) |
| PiP Lite | 로컬 H.264 MP4, 160×90, 5fps, 10초 반복, 오디오 트랙 없음 (1605 bytes) |

Safari와 홈 화면 앱을 따로 시험해 주세요. PiP가 활성화되어도 채팅·번역·기억 수집이 유지되는지 별도로 확인해야 합니다. 같은 화면 밝기와 네트워크 조건에서 OFF/Audio/PiP Lite 각 1/5/15분 복귀 및 60분 배터리 비교를 권장합니다. 발열 또는 과도한 소모가 있으면 중단해 주세요. 강제 종료나 RAM 부족으로 인한 재로딩 방지는 보장하지 않습니다. HTTP 환경과 홈 화면 앱에서 API가 제한될 수 있습니다.

## English

Install the fork URL above using the default main branch (do not run the original extension at the same time). If already installed from this fork, update it manually and reload. Open Extensions → Silence Player · Lab. Start Audio or PiP Lite manually; after the video starts, press PiP start. Use OFF to stop and release media. Receiving the native PiP exit event also stops playback. Test Safari and home-screen web app separately; compare reloads and battery drain against OFF under identical conditions. No automatic playback, polling, observers, or extra API calls. The two-click PiP workflow respects browser user-gesture rules. Native media controls may also be used where available.

## Development

`node --test player.test.mjs` (Node 22+; mocked media APIs, not a real-device PiP test). The default main branch contains the experimental build; the original upstream baseline remains in Git history. The tiny local video can be regenerated with FFmpeg:

```sh
ffmpeg -f lavfi -i color=c=black:s=160x90:r=5 -t 10 -an -c:v libx264 -profile:v baseline -pix_fmt yuv420p -g 50 -bsf:v filter_units=remove_types=6 -movflags +faststart pip-lite.mp4
```
