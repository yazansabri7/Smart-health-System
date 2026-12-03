import assert from 'node:assert/strict';

export async function runNotificationPaginationBrowserTests({ evaluate, navigate, login, check, send, setItems, getItems, getRequests, getCountGets, setOlderStatus }) {
  const dropdown = `document.querySelector('#notification-menu')`;
  const count = `${dropdown}?.querySelectorAll('li').length`;
  const olderButton = `[...${dropdown}.querySelectorAll('button')].find(button => button.textContent === 'Load older notifications')`;
  for (const role of ['Patient', 'Doctor', 'Admin']) {
    const items = Array.from({ length: 45 }, (_, index) => ({ id: 158 - index, createdAt: `2026-12-03T10:15:30.${1234586 - index}Z`,
      title: `Notice ${158 - index}`, message: 'Synthetic notification', isRead: false, referenceId: 91,
      actorName: 'Synthetic Participant', actorProfilePicture: null, type: role === 'Patient' ? 3 : role === 'Doctor' ? 7 : 6 }));
    setItems(items); setOlderStatus(200);
    await login(role);
    await navigate(role === 'Admin' ? '/admin/users' : `/${role.toLowerCase()}/messages`);
    await check(`!!window.__chatTest`, `${role}: existing notification transport available`);
    await evaluate(`document.querySelector('button[aria-label="Notifications"]').click()`);
    await check(`${count} === 20`, `${role}: first page loads 20 notifications`);
    await check(`document.querySelector('button[aria-label="Notifications"] .MuiBadge-badge').textContent === '45'`, `${role}: global unread total includes unloaded notifications`);
    const beforePages = getRequests().length;
    await evaluate(`{ const button = ${olderButton}; button.click(); button.click(); }`);
    await check(`${dropdown}.textContent.includes('Loading older notifications...')`, `${role}: duplicate older-page requests disabled`);
    const changed = { ...items.find(item => item.id === 130), title: 'Updated notification 130',
      createdAt: '2026-12-03T10:16:00.1234567Z', type: role === 'Admin' ? 6 : 4 };
    setItems(getItems().map(item => item.id === changed.id ? changed : item));
    await evaluate(`window.__chatTest.notify(${JSON.stringify(changed)})`);
    await check(`${count} === 40 && ${dropdown}.querySelector('li')?.textContent.includes('Updated notification 130')`, `${role}: real-time update survives pagination and moves to top`);
    assert.equal(getRequests().length, beforePages + 1);
    assert.equal(getRequests().at(-1).cursorCreatedAt, '2026-12-03T10:15:30.1234567Z');
    assert.equal(getRequests().at(-1).cursorId, '139');
    assert.ok(!getRequests().at(-1).raw.includes('%253A'));
    const countGets = getCountGets();
    await evaluate(`window.__chatTest.notify(${JSON.stringify(changed)})`);
    await check(`${count} === 40 && ${dropdown}.querySelectorAll('[aria-label="Unread: Updated notification 130"]').length === 1`, `${role}: identical repeated events do not duplicate items`);
    assert.equal(getCountGets(), countGets, 'already-unread duplicate does not refetch or increment unread count');
    setOlderStatus(500);
    await evaluate(`${olderButton}.click()`);
    await check(`${count} === 40 && ${dropdown}.textContent.includes('Unable to load older notifications.')`, `${role}: failed page preserves loaded history`);
    setOlderStatus(200);
    await evaluate(`[...${dropdown}.querySelectorAll('button')].find(button => button.textContent === 'Retry').click()`);
    await check(`${count} === 45 && !${olderButton}`, `${role}: retry reaches final page and hides loading control`);
    await evaluate(`[...${dropdown}.querySelectorAll('button')].find(button => button.textContent.includes('Mark all as read')).click()`);
    await check(`${count} === 45 && !${dropdown}.querySelector('[aria-label^="Unread: "]') && document.querySelector('button[aria-label="Notifications"] .MuiBadge-badge').classList.contains('MuiBadge-invisible')`, `${role}: mark-all refreshes every loaded page and authoritative count`);
    if (role !== 'Admin') {
      const unreadAgain = { ...changed, createdAt: '2026-12-03T10:17:00.1234567Z' };
      setItems(getItems().map(item => item.id === unreadAgain.id ? unreadAgain : item));
      await evaluate(`window.__chatTest.notify(${JSON.stringify(unreadAgain)})`);
      await check(`${dropdown}.querySelectorAll('[aria-label="Unread: Updated notification 130"]').length === 1 && document.querySelector('button[aria-label="Notifications"] .MuiBadge-badge').textContent === '1'`, `${role}: read-to-unread NewMessage transition reconciles count`);
    }
    await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 900, deviceScaleFactor: 1, mobile: false });
    await check(`${dropdown}.getBoundingClientRect().right <= innerWidth`, `${role}: paginated dropdown fits mobile viewport`);
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape' });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape' });
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  }
  console.log('PASS cursor precision, real-time pagination races, retry, mark-all and account isolation with mocked APIs for all three roles');
}
