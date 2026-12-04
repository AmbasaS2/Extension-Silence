import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer } from './index.js';
import fs from 'node:fs';

function fixture(options = {}) {
    const host = { children: [], append(m) { this.children.push(m); } };
    const status = {};
    const pip = { disabled: true };
    const created = [];
    const doc = {
        pictureInPictureEnabled: !options.webkit && !options.unsupported,
        pictureInPictureElement: null,
        async exitPictureInPicture() {
            const old = this.pictureInPictureElement;
            this.pictureInPictureElement = null;
            old?.dispatchEvent(new Event('leavepictureinpicture'));
        },
        createElement(mode) {
            const m = new EventTarget();
            Object.assign(m, {
                mode, paused: true, readyState: 0, style: {}, plays: 0,
                setAttribute() {},
                removeAttribute(key) { delete this[key]; },
                load() { this.released = true; },
                remove() { host.children = host.children.filter(x => x !== this); },
                pause() { this.paused = true; this.dispatchEvent(new Event('pause')); },
                async play() {
                    this.plays++;
                    if (options.rejectPlay) throw Error('play');
                    if (options.delayedPlay) await options.delayedPlay;
                    this.paused = false;
                    this.readyState = 1;
                    this.dispatchEvent(new Event('loadedmetadata'));
                    this.dispatchEvent(new Event('playing'));
                },
            });
            if (mode === 'video' && !options.unsupported) {
                if (options.webkit) {
                    m.webkitPresentationMode = 'inline';
                    m.webkitSupportsPresentationMode = () => !m.paused;
                    m.webkitSetPresentationMode = value => {
                        m.webkitPresentationMode = value;
                        m.dispatchEvent(new Event('webkitpresentationmodechanged'));
                    };
                } else {
                    m.requestPictureInPicture = async () => {
                        if (options.rejectPip) throw Error('pip');
                        if (options.delayedPip) await options.delayedPip;
                        doc.pictureInPictureElement = m;
                        m.dispatchEvent(new Event('enterpictureinpicture'));
                    };
                }
            }
            created.push(m);
            return m;
        },
    };
    const player = createPlayer(doc, host, status, pip, name => '/test/' + name);
    return { doc, host, status, pip, created, player };
}
test('OFF: zero media until the user acts', () => {
    const f = fixture();
    assert.equal(f.created.length, 0);
    assert.equal(f.host.children.length, 0);
    assert.equal(f.pip.disabled, true);
});
test('Audio uses original local track; OFF releases it', async () => {
    const f = fixture();
    await f.player.start('audio');
    const m = f.created[0];
    assert.equal(m.src, '/test/silence.m4a');
    assert.equal(m.loop, true);
    assert.equal(m.plays, 1);
    f.player.stop();
    assert.equal(f.host.children.length, 0);
    assert.equal(m.paused, true);
    assert.equal(m.released, true);
    assert.equal(m.src, undefined);
});
test('mode switch releases previous media; standard PiP enters/exits', async () => {
    const f = fixture();
    await f.player.start('audio');
    await f.player.start('video');
    const [audio, video] = f.created;
    assert.equal(audio.released, true);
    assert.deepEqual(f.host.children, [video]);
    assert.equal(video.src, '/test/pip-lite.mp4');
    assert.equal(video.playsInline, true);
    assert.equal(video.muted, true);
    assert.equal(f.pip.disabled, false);
    await f.player.enterPip();
    assert.equal(f.doc.pictureInPictureElement, video);
    assert.equal(f.pip.disabled, true);
    await f.doc.exitPictureInPicture();
    assert.equal(f.host.children.length, 0);
    assert.equal(video.released, true);
});
test('WebKit presentation mode entry and native exit', async () => {
    const f = fixture({webkit: true});
    await f.player.start('video');
    const video = f.created[0];
    await f.player.enterPip();
    assert.equal(video.webkitPresentationMode, 'picture-in-picture');
    video.webkitSetPresentationMode('inline');
    assert.equal(video.released, true);
    assert.equal(f.host.children.length, 0);
});
test('unsupported PiP does not start playback', async () => {
    const f = fixture({unsupported: true});
    await f.player.start('video');
    assert.equal(f.host.children.length, 0);
    assert.equal(f.created[0].plays, 0);
});
test('play rejection releases source', async () => {
    const f = fixture({rejectPlay: true});
    await f.player.start('audio');
    assert.equal(f.host.children.length, 0);
    assert.equal(f.created[0].released, true);
});
test('PiP rejection releases source instead of continuing in background', async () => {
    const f = fixture({rejectPip: true});
    await f.player.start('video');
    await f.player.enterPip();
    assert.equal(f.host.children.length, 0);
    assert.equal(f.created[0].released, true);
});
test('OFF while PiP request is pending cannot revive old video', async () => {
    let resolve;
    const f = fixture({delayedPip: new Promise(r => { resolve = r; })});
    await f.player.start('video');
    const pending = f.player.enterPip();
    f.player.stop();
    resolve();
    await pending;
    assert.equal(f.doc.pictureInPictureElement, null);
    assert.equal(f.host.children.length, 0);
    assert.match(f.status.textContent, /OFF/);
});
test('OFF while play is pending cannot restart playback', async () => {
    let resolve;
    const f = fixture({delayedPlay: new Promise(r => { resolve = r; })});
    const pending = f.player.start('video');
    f.player.stop();
    resolve();
    await pending;
    assert.equal(f.created[0].paused, true);
    assert.equal(f.host.children.length, 0);
    assert.match(f.status.textContent, /OFF/);
});
test('native pause does not restart media', async () => {
    const f = fixture();
    await f.player.start('audio');
    f.created[0].pause();
    assert.equal(f.created[0].plays, 1);
    assert.match(f.status.textContent, /일시정지/);
});
test('no polls, observers, canvas, or scheduled rendering', () => {
    const src = fs.readFileSync(new URL('./index.js', import.meta.url), 'utf8');
    assert.doesNotMatch(src, /setInterval|setTimeout|MutationObserver|ResizeObserver|requestAnimationFrame|canvas|fetch\s*\(/);
});
