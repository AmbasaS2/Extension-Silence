// Experimental fork of Silence Player by Cohee1207 (AGPL-3.0).
// Original silence audio copyright: henk717.
const asset = name => new URL(name, import.meta.url).href;

export function createPlayer(doc, host, status, pipButton, assetUrl = asset) {
    let active = null;
    const tell = text => { status.textContent = text; };
    const isPip = m => doc.pictureInPictureElement === m || m.webkitPresentationMode === 'picture-in-picture';
    const canPip = m => (doc.pictureInPictureEnabled === true && typeof m.requestPictureInPicture === 'function') ||
        (typeof m.webkitSetPresentationMode === 'function' && typeof m.webkitSupportsPresentationMode === 'function' &&
            m.webkitSupportsPresentationMode('picture-in-picture'));
    function exitOwnPip(m) {
        try {
            if (doc.pictureInPictureElement === m && typeof doc.exitPictureInPicture === 'function') {
                Promise.resolve(doc.exitPictureInPicture()).catch(() => {});
            } else if (m.webkitPresentationMode === 'picture-in-picture') {
                m.webkitSetPresentationMode('inline');
            }
        } catch { /* playback and source are released below */ }
    }
    function stop(message = 'OFF · 재생이 중지되었습니다.') {
        const old = active;
        active = null;
        pipButton.disabled = true;
        if (old) {
            exitOwnPip(old.media);
            old.media.pause();
            old.media.removeAttribute('src');
            old.media.load();
            old.media.remove();
        }
        tell(message);
    }
    function update(s) {
        if (active !== s) return;
        if (s.mode === 'video' && isPip(s.media)) {
            s.entered = true;
            pipButton.disabled = true;
            tell(s.media.paused ? 'PiP · 일시정지 상태입니다.' : 'PiP · 영상 재생 중입니다. 화면 유지 효과는 직접 확인해 주세요.');
            return;
        }
        pipButton.disabled = s.mode !== 'video' || s.pending || s.media.paused ||
            s.media.readyState < 1 || !canPip(s.media);
        if (s.media.paused) {
            tell(s.mode === 'audio' ? 'Audio · 일시정지 상태입니다.' : 'PiP Lite · 일시정지 상태입니다.');
        } else if (s.mode === 'audio') {
            tell('Audio · 무음 오디오 재생 중입니다.');
        } else if (s.media.readyState >= 1 && !canPip(s.media)) {
            tell('PiP Lite · PiP 지원 여부가 확인되지 않았습니다. 영상의 PiP 버튼을 확인하거나 OFF로 종료해 주세요.');
        } else {
            tell(s.pending ? 'PiP 전환을 요청했습니다.' : 'PiP Lite · 영상 준비 중/재생 중입니다. PiP 시작을 눌러 주세요.');
        }
    }
    async function start(mode) {
        if (mode !== 'audio' && mode !== 'video') return;
        stop();
        const m = doc.createElement(mode);
        const s = { mode, media: m, pending: false, entered: false };
        if (mode === 'video' && typeof m.requestPictureInPicture !== 'function' && typeof m.webkitSetPresentationMode !== 'function') {
            tell('PiP · 이 브라우저에는 지원되는 PiP API가 없습니다.');
            return;
        }
        active = s;
        m.loop = true;
        m.controls = true;
        m.preload = 'none';
        m.style.maxWidth = '100%';
        m.style.display = 'block';
        if (mode === 'video') {
            m.muted = true;
            m.defaultMuted = true;
            m.playsInline = true;
            m.setAttribute('playsinline', '');
            m.width = 160;
            m.height = 90;
        }
        const changed = () => update(s);
        m.addEventListener('playing', changed);
        m.addEventListener('pause', changed);
        m.addEventListener('loadedmetadata', changed);
        m.addEventListener('canplay', changed);
        m.addEventListener('error', () => {
            if (active === s) stop('미디어 재생 오류입니다. 다시 시도해 주세요.');
        });
        if (mode === 'video') {
            m.addEventListener('enterpictureinpicture', () => {
                if (active !== s) { exitOwnPip(m); return; }
                s.entered = true;
                update(s);
            });
            m.addEventListener('leavepictureinpicture', () => {
                if (active === s) stop('OFF · PiP를 종료했습니다.');
            });
            m.addEventListener('webkitpresentationmodechanged', () => {
                if (active !== s) { exitOwnPip(m); return; }
                if (isPip(m)) { s.entered = true; update(s); }
                else if (s.entered) stop('OFF · PiP를 종료했습니다.');
                else update(s);
            });
        }
        m.src = assetUrl(mode === 'audio' ? 'silence.m4a' : 'pip-lite.mp4');
        host.append(m);
        tell('미디어 재생을 시작합니다.');
        try {
            await m.play(); // Called directly from the user's click, never automatically.
            if (active === s) update(s);
            else m.pause();
        } catch {
            if (active === s) stop('재생을 시작하지 못했습니다. 버튼을 다시 눌러 주세요.');
        }
    }
    async function enterPip() {
        const s = active;
        if (!s || s.mode !== 'video' || s.pending || s.entered || pipButton.disabled) return;
        const m = s.media;
        s.pending = true;
        pipButton.disabled = true;
        tell('PiP 전환을 요청했습니다.');
        try {
            if (typeof m.webkitSetPresentationMode === 'function' &&
                typeof m.webkitSupportsPresentationMode === 'function' && m.webkitSupportsPresentationMode('picture-in-picture')) {
                m.webkitSetPresentationMode('picture-in-picture');
            } else if (doc.pictureInPictureEnabled && typeof m.requestPictureInPicture === 'function') {
                await m.requestPictureInPicture();
            } else {
                throw new Error('PiP unavailable');
            }
            if (active !== s) { exitOwnPip(m); return; }
            s.pending = false;
            if (isPip(m)) { s.entered = true; update(s); }
            else {
                update(s);
                tell('PiP 전환이 아직 확인되지 않았습니다. 영상의 PiP 버튼을 사용하거나 OFF로 종료해 주세요.');
            }
        } catch {
            if (active === s) stop('PiP 전환에 실패했습니다. Safari에서 다시 시도해 주세요.');
        }
    }
    return { start, stop, enterPip };
}

export function mount(doc) {
    const container = doc.getElementById('silence_container') ?? doc.getElementById('extensions_settings');
    if (!container || doc.getElementById('ambasa-silence-lab')) return;
    const root = doc.createElement('div');
    root.id = 'ambasa-silence-lab';
    root.className = 'inline-drawer';
    root.innerHTML = `
        <div class="inline-drawer-toggle inline-drawer-header">
            <b>Silence Player · Lab</b>
            <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content">
            <div class="flex-container flexWrap">
                <button type="button" class="menu_button" data-action="off">OFF</button>
                <button type="button" class="menu_button" data-action="audio">Audio</button>
                <button type="button" class="menu_button" data-action="video">PiP Lite</button>
                <button type="button" class="menu_button" data-action="pip" disabled>PiP 시작</button>
            </div>
            <small data-status role="status" aria-live="polite">OFF · 재생 중인 미디어가 없습니다.</small>
            <div data-media></div>
            <small>실험판입니다. 배터리 소모와 화면 유지 여부를 비교해 주세요. 사용 후 OFF로 종료해 주세요.</small>
        </div>`;
    container.append(root);
    const button = action => root.querySelector('[data-action="' + action + '"]');
    const player = createPlayer(doc, root.querySelector('[data-media]'), root.querySelector('[data-status]'), button('pip'));
    button('off').addEventListener('click', () => player.stop());
    button('audio').addEventListener('click', () => void player.start('audio'));
    button('video').addEventListener('click', () => void player.start('video'));
    button('pip').addEventListener('click', () => void player.enterPip());
}

if (typeof jQuery === 'function') jQuery(() => mount(document));
