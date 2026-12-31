(function(){
  // ---------------------------------------------------------------
  // Two food menus on one site:
  //   full    every dish (normal days)
  //   wedthu  the short kitchen menu for Wednesday and Thursday
  // Customers get the right one by the day in Bangkok, whatever their
  // phone's own time zone is.
  //
  // Which dishes are on the short menu is set in the JSON files:
  //   section "wedThuOnly": true   on Wed-Thu show only its items marked
  //                                "wedThu": true (new items stay off
  //                                the short menu until they are marked)
  //   item "wedThu": false         hide this one on Wed-Thu, in any section
  //
  // Staff can look at either menu on their own phone from /staff/. That
  // choice stays on that phone, and ends by itself at the next DAY_STARTS.
  // ---------------------------------------------------------------
  var SHORT_DAYS = [3, 4];  // 0 = Sunday ... 3 = Wednesday, 4 = Thursday
  var DAY_STARTS = 6;       // 6:00: after midnight still counts as the night before
  var KEY = 'oldpals-menu-set';

  // The working day in Bangkok (UTC+7, no daylight saving).
  function workDay(){ return new Date(Date.now() + (7 - DAY_STARTS) * 3600000); }
  function dayId(){ return workDay().toISOString().slice(0, 10); }
  function today(){ return SHORT_DAYS.indexOf(workDay().getUTCDay()) >= 0 ? 'wedthu' : 'full'; }

  function choice(){ // 'full' or 'wedthu' picked by staff on this phone, else 'auto'
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.day === dayId() && (s.set === 'full' || s.set === 'wedthu')) return s.set;
    } catch (e) {}
    return 'auto';
  }
  function choose(set){
    try {
      if (set === 'auto') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, JSON.stringify({ set: set, day: dayId() }));
    } catch (e) {}
    return choice() === set;
  }
  function current(){ var c = choice(); return c === 'auto' ? today() : c; }
  function shows(item, section){
    if (current() !== 'wedthu') return true;
    return section && section.wedThuOnly ? item.wedThu === true : item.wedThu !== false;
  }

  window.MenuSet = { today: today, choice: choice, choose: choose, current: current, shows: shows };

  // Menu pages: tell staff when they are not seeing what customers see.
  var script = document.currentScript, header = document.querySelector('header');
  if (script.hasAttribute('data-menu-page')){
    if (choice() !== 'auto' && header){
      var a = document.createElement('a');
      a.href = script.getAttribute('data-menu-page');
      a.textContent = 'มุมมองพนักงาน: ' + (choice() === 'full' ? 'เมนูเต็ม' : 'เมนู พ.-พฤ.') + ' · เปลี่ยน';
      a.style.cssText = 'display:block;max-width:420px;margin:12px auto 0;padding:11px 14px;background:#fff3c4;border:1px solid #e6cf7a;border-radius:6px;color:#5a4a10;font-size:14px;text-align:center;text-decoration:none';
      header.appendChild(a);
    }
    // A page left open since another day (or before a change on /staff/) reloads.
    var shown = choice() + current();
    var check = function(){ if (choice() + current() !== shown) location.reload(); };
    document.addEventListener('visibilitychange', function(){ if (!document.hidden) check(); });
    window.addEventListener('pageshow', check);
  }
})();
