import { tablerIcon } from '../public/assets/icons.js';
import { createSchedulePicker } from './schedule-picker.js';

export function renderGuildEvents(root, { eventTypes, raidInstances, request, createRaid, openRaid, changeRaidSignup, getActiveCharacter, signupChoices, loadTeams, agendaOnly = false, showAll = false, limit = Infinity, onViewAll }) {
  const make = (tag, text, className) => {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (className) element.className = className;
    return element;
  };
  const button = (text, action, label) => {
    const element = make('button',text);
    if (['←','→'].includes(text)) element.replaceChildren(tablerIcon(text === '←' ? 'arrow-left' : 'arrow-right'));
    element.type = 'button';
    if (label) element.setAttribute('aria-label',label);
    element.addEventListener('click',action);
    return element;
  };
  const dayAt = date => new Date(date.getFullYear(),date.getMonth(),date.getDate());
  const addDays = (date, offset) => new Date(date.getFullYear(),date.getMonth(),date.getDate()+offset);
  const monthAt = (date, offset = 0) => new Date(date.getFullYear(),date.getMonth()+offset,1);
  let today = dayAt(new Date());
  let month = monthAt(today);
  let selected = showAll ? null : +today;
  let agendaEvents = [];
  let monthEvents = [];
  let loading = true;
  let agendaLoaded = false;
  let revision = 0;
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const dayLabel = new Intl.DateTimeFormat(undefined,{weekday:'long',day:'numeric',month:'long'});
  const monthLabel = new Intl.DateTimeFormat(undefined,{month:'long',year:'numeric'});
  const timeLabel = new Intl.DateTimeFormat(undefined,{timeStyle:'short'});
  const dot = type => {
    const element = make('span',undefined,'guild-event-dot');
    element.style.backgroundColor = eventTypes[type];
    element.setAttribute('aria-hidden','true');
    return element;
  };

  const layout = make('div',undefined,'guild-events-layout');
  const agenda = make('section',undefined,'raid-card guild-events-agenda');
  const agendaHead = make('header',undefined,'guild-events-agenda-head');
  const heading = make('h3','Upcoming Events');
  const viewAll = button('View all',()=>{if(onViewAll){onViewAll();return;}selected=null;drawAgenda();drawCalendar();},'View all upcoming events');
  agendaHead.append(heading,viewAll);
  const weekStrip = make('div',undefined,'guild-agenda-week');
  weekStrip.setAttribute('role','group');weekStrip.setAttribute('aria-label','Choose an agenda day');
  const timezone = make('p','Times in '+zone,'guild-events-zone guild-agenda-timezone');
  const rows = make('div');
  const status = make('p',undefined,'guild-events-status');
  status.setAttribute('role','status');
  agenda.append(agendaHead,weekStrip,status,rows,timezone);

  const side = make('aside',undefined,'guild-events-sidebar');
  const calendar = make('section',undefined,'raid-card guild-events-calendar');
  calendar.setAttribute('aria-label','Events calendar');
  const nav = make('div',undefined,'raid-calendar-month');
  const monthTitle = make('strong',undefined,'guild-calendar-month-title');
  monthTitle.setAttribute('aria-live','polite');
  function shift(offset) {
    month = monthAt(month,offset);
    selected = null;
    load(false);
  }
  const monthActions = make('div',undefined,'guild-calendar-controls');
  monthActions.append(button('←',()=>shift(-1),'Previous month'),button('Today',()=>{
    month = monthAt(new Date()); selected = +dayAt(new Date()); load(false);
  },'Show current month'),button('→',()=>shift(1),'Next month'));
  nav.append(monthTitle,monthActions);
  const weekdays = make('div',undefined,'raid-calendar-week');
  for (let index = 0; index < 7; index++) {
    const date = new Date(2024,0,1+index);
    const weekday = make('span',new Intl.DateTimeFormat(undefined,{weekday:'short'}).format(date));
    weekday.title = new Intl.DateTimeFormat(undefined,{weekday:'long'}).format(date);
    weekdays.append(weekday);
  }
  const days = make('div',undefined,'raid-calendar-days');
  const legend = make('div',undefined,'guild-events-legend');
  for (const type of Object.keys(eventTypes)) {
    const key = make('span');
    key.append(dot(type),type);
    legend.append(key);
  }
  calendar.append(nav,weekdays,days,legend);

  const form = make('form',undefined,'raid-card guild-events-plan');
  form.id = 'planGuildEvent';
  form.hidden = true;
  const formHeading = make('header',undefined,'guild-events-plan-head');
  let editing = null;
  let editTrigger;
  const closeForm = button('',()=>{
    form.hidden = true;
    (editTrigger ?? document.getElementById('newRaid'))?.focus();
  },'Close event form');
  closeForm.append(tablerIcon('x'));
  const formTitle = make('h3','Plan an Event');
  formHeading.append(formTitle,closeForm);
  form.append(formHeading);
  function field(caption, control) {
    const label = make('label',caption);
    label.append(control);
    return label;
  }
  const title = make('input');
  title.required = true;
  title.maxLength = 80;
  title.placeholder = 'Deadmines run';
  const types = make('fieldset',undefined,'guild-event-types');
  types.append(make('legend','Type'));
  const choices = make('div',undefined,'guild-event-type-choices');
  const raid = make('select');
  raid.append(new Option('Choose a raid',''));
  for (const [key, instance] of Object.entries(raidInstances)) raid.append(new Option(instance.name,key));
  const raidField = field('Raid instance',raid);
  raidField.hidden = true;
  const team = make('select');
  team.setAttribute('aria-label','Raid team');
  team.append(new Option('No team (open raid)',''));
  const teamField = field('Raid team',team);
  const teamStatus = make('p',undefined,'guild-events-status');
  teamStatus.setAttribute('role','status');
  teamField.append(teamStatus);
  teamField.hidden = true;
  let teamsLoaded = false, teamsLoading = false;
  async function fetchTeams() {
    if (!loadTeams || teamsLoaded || teamsLoading) return;
    teamsLoading = true;
    team.disabled = true;
    teamStatus.replaceChildren('Loading teams…');
    try {
      const {teams} = await loadTeams();
      for (const entry of teams) team.append(new Option(entry.name,entry.id));
      teamsLoaded = true;
      teamStatus.replaceChildren(teams.length ? '' : 'Create a raid team in Raiding to select it here.');
    } catch {
      teamStatus.replaceChildren('Could not load raid teams. ',button('Retry',fetchTeams));
    } finally {
      teamsLoading = false;
      team.disabled = form.elements.eventType.value !== 'Raid';
    }
  }
  const radios = new Map();
  for (const type of Object.keys(eventTypes)) {
    const label = make('label');
    const radio = make('input');
    radio.type = 'radio';
    radio.name = 'eventType';
    radio.value = type;
    radio.defaultChecked = type === 'Dungeon';
    radios.set(type, radio);
    radio.addEventListener('change',updateType);
    const chip = make('span');
    chip.append(dot(type),type);
    label.append(radio,chip);
    choices.append(label);
  }
  types.append(choices);
  function updateType() {
    const isRaid = form.elements.eventType.value === 'Raid';
    const chooseRaid = isRaid && !editing;
    raidField.hidden = !chooseRaid;
    teamField.hidden = !chooseRaid;
    team.disabled = !chooseRaid || teamsLoading;
    if (chooseRaid) fetchTeams();
    raid.required = chooseRaid;
    title.required = !chooseRaid;
    title.placeholder = chooseRaid ? 'Defaults to the raid name' : 'Deadmines run';
  }
  const start = createSchedulePicker({label:'Start'});
  const localTime = make('p','Your local time · '+zone,'guild-events-zone');
  const repeat = make('select');
  repeat.append(new Option('Does not repeat','1'),new Option('Weekly','weekly'));
  const weeks = make('input');
  weeks.type = 'number';
  weeks.min = '2';
  weeks.max = '12';
  weeks.defaultValue = '2';
  const repeatField = field('Repeat',repeat);
  const weeksField = field('Number of weekly occurrences',weeks);
  function updateRepeat() {
    weeksField.hidden = Boolean(editing) || repeat.value !== 'weekly';
    weeks.required = !weeksField.hidden;
    weeks.disabled = weeksField.hidden;
  }
  repeat.addEventListener('change',updateRepeat);
  const details = make('details');
  const end = createSchedulePicker({label:'End',optional:true});
  const description = make('textarea');
  description.maxLength = 1000;
  description.rows = 3;
  details.append(make('summary','End time and description'),end.element,field('Description',description));
  const submit = make('button','Create Event','raid-primary');
  const formStatus = make('p',undefined,'guild-events-status');
  formStatus.setAttribute('role','status');
  form.append(field('Title',title),types,teamField,raidField,start.element,localTime,
    repeatField,weeksField,details,submit,formStatus);
  updateRepeat();
  side.append(agenda,form);
  layout.append(calendar,side);
  if (agendaOnly) root.replaceChildren(agenda,form);
  else root.replaceChildren(layout);

  function openForm(entry = null, trigger = null) {
    if (submit.disabled) return;
    editing = entry;
    editTrigger = trigger;
    form.reset();
    start.reset();
    end.reset();
    formTitle.textContent = entry ? 'Edit Event' : 'Plan an Event';
    submit.textContent = entry ? 'Save Changes' : 'Create Event';
    formStatus.textContent = '';
    repeatField.hidden = Boolean(entry);
    repeat.disabled = Boolean(entry);
    for (const [type, radio] of radios) {
      radio.disabled = entry?.type === 'Raid' ? type !== 'Raid' : Boolean(entry) && type === 'Raid';
      if (entry) radio.checked = type === entry.type;
    }
    if (entry) {
      title.value = entry.title;
      description.value = entry.description || '';
      start.setValue(new Date(entry.starts_at));
      if (entry.ends_at) end.setValue(new Date(entry.ends_at));
    }
    updateType();
    updateRepeat();
    details.open = Boolean(entry?.ends_at || entry?.description);
    form.hidden = false;
    form.scrollIntoView({block:'nearest'});
    title.focus({preventScroll:true});
  }

  form.addEventListener('submit',async event => {
    event.preventDefault();
    if ((editing || form.elements.eventType.value !== 'Raid') && !title.value.trim()) {
      formStatus.textContent = 'Enter an event title.';
      title.focus();
      return;
    }
    const first = start.value();
    const last = end.value();
    if (!first || (!editing && +first <= Date.now())) {
      formStatus.textContent = start.hasDate() ? (editing ? 'Choose a valid start time.' : 'Choose a valid future start time.') : 'Choose a start date.';
      start.focus();
      return;
    }
    if (end.hasDate() && (!last || +last <= +first)) {
      formStatus.textContent = last ? 'End time must be after the start.' : 'Choose a valid end time.';
      details.open = true;
      end.focus();
      return;
    }
    const type = form.elements.eventType.value;
    const input = {
      type, title: title.value, startsAt: first.toISOString(), endsAt: last?.toISOString() ?? null,
      description: description.value,
      dates: Array.from({length: repeat.value === 'weekly' ? Number(weeks.value) : 1},
        (_, index) => index === 0 ? first.toISOString() : addDaysKeepingTime(first,index * 7)),
    };
    submit.disabled = true;
    formStatus.textContent = '';
    try {
      const result = editing
        ? await request('',{...input,action:'edit',id:editing.id})
        : type === 'Raid'
        ? await createRaid({...input, teamId:team.value || null, instance:raid.value, size:raidInstances[raid.value].size, notes:input.description, fromEvents:true})
        : await request('',input);
      month = monthAt(first);
      selected = +dayAt(first);
      if (editing) {
        form.hidden = true;
        await load(true);
        if (!status.textContent) status.textContent = 'Event updated.';
        heading.focus();
      } else {
        form.reset();
        start.reset();
        end.reset();
        updateType();
        updateRepeat();
        details.open = false;
        formStatus.textContent = result.count === 1 ? 'Event created.' : result.count+' events created.';
        await load(true);
      }
    } catch (error) {
      formStatus.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  });

  function addDaysKeepingTime(date, offset) {
    const next = new Date(date);
    next.setDate(next.getDate()+offset);
    return next.toISOString();
  }

  function flyerLink(event, className, text = event.title) {
    const item = make(event.flyer_id ? 'a' : 'span',text,className);
    if (event.flyer_id) item.href = '/event/'+encodeURIComponent(event.flyer_id);
    return item;
  }

  function groupsFor(events) {
    const groups = new Map();
    for (const event of [...events].sort((a,b) => a.starts_at.localeCompare(b.starts_at))) {
      const key = +dayAt(new Date(event.starts_at));
      if (!groups.has(key)) groups.set(key,[]);
      groups.get(key).push(event);
    }
    return groups;
  }

  heading.tabIndex = -1;
  function drawAgenda() {
    heading.textContent = !agendaOnly && selected !== null ? dayLabel.format(new Date(selected)) : 'Upcoming events';
    if (!agendaOnly) viewAll.hidden = selected === null;
    rows.replaceChildren();
    weekStrip.replaceChildren();
    const activeDay = selected === null ? today : new Date(selected);
    const monday = addDays(activeDay,-((activeDay.getDay()+6)%7));
    for (let index=0;index<7;index++) {
      const date=addDays(monday,index);
      const dayButton=button('',()=>{selected=+date;drawAgenda();drawCalendar();},dayLabel.format(date));
      dayButton.setAttribute('aria-pressed',String(+date===selected));
      dayButton.append(make('strong',String(date.getDate()).padStart(2,'0')),make('small',new Intl.DateTimeFormat(undefined,{weekday:'short'}).format(date)));
      weekStrip.append(dayButton);
    }
    if (loading) return;
    const available = selected === null ? agendaEvents.filter(event => Date.parse(event.starts_at) >= +today)
      : monthEvents.filter(event => +dayAt(new Date(event.starts_at)) === selected);
    const events = [...available].sort((a,b)=>a.starts_at.localeCompare(b.starts_at)).slice(0,limit);
    for (const [day, items] of groupsFor(events)) {
      const section = make('section',undefined,'guild-events-day');
      if (selected === null) section.append(make('h4',(day === +today ? 'Today · ' : '')+dayLabel.format(new Date(day))));
      for (const event of items) {
        const time = make('time',undefined,'guild-event-time');
        const range = timeLabel.format(new Date(event.starts_at))+(event.ends_at ? ' – '+timeLabel.format(new Date(event.ends_at)) : '');
        time.append(tablerIcon('clock'),range);
        time.dateTime = event.starts_at;
        if (event.ends_at) time.title = 'Ends '+timeLabel.format(new Date(event.ends_at));
        const name = make('div',undefined,'guild-event-copy');
        const type = make('small',event.type);
        type.style.color = eventTypes[event.type];
        const title = make('strong');
        title.append(flyerLink(event,'guild-event-title-link'));
        name.append(title);
        const metadata=make('div',undefined,'guild-event-meta');
        metadata.append(type,make('small','Created by '+(event.created_by || 'Unknown'),'guild-event-creator'));
        if (event.team_name) metadata.append(make('small',event.team_name,'guild-event-team'));
        name.append(metadata);
        if (event.description) name.append(make('p',event.description,'guild-event-description'));
        function signupSummary() {
          const parts = [event.type === 'Raid' && event.size ? event.signups+' / '+event.size+' signed up' : event.type === 'Other' ? event.signups+' RSVPs' : event.signups ? event.signups+' signed up' : 'No sign-ups yet'];
          if (event.flyer_pending) parts.push(event.flyer_pending+' pending');
          if (event.my_status === 'Pending') parts.push('Your RSVP is pending');
          if (event.my_status === 'Waitlist') parts.push('On waitlist');
          if (event.my_status === 'Going') parts.push('You’re going');
          if (event.my_status === 'Bench') parts.push('On bench');
          if (event.joined && !event.my_status) parts.push('Signed up');
          if (event.type === 'Other' && ['Late','Tentative','Absent'].includes(event.my_status)) parts.push('Your RSVP: '+event.my_status);
          return parts.join(' · ');
        }
        const count = make('small',signupSummary(),'guild-event-count');
        const isRaid = event.type === 'Raid';
        const canSignup = Date.parse(event.starts_at) > Date.now() && (!isRaid || event.state === 'Open');
        const actionLabel = () => event.joined ? 'Leave' : isRaid && event.size && event.signups >= event.size && event.waitlist ? 'Join waitlist' : 'Sign up';
        let picker;
        async function saveSignup(choice) {
          action.disabled = true;
          status.textContent = '';
          try {
            const character = event.type === 'Other' && !event.joined ? await getActiveCharacter() : undefined;
            const result = isRaid
              ? await changeRaidSignup(event.id,!event.joined,choice)
              : await request('',{action:'signup',id:event.id,joined:!event.joined, ...(character ? {character} : {})});
            if (!result) return;
            Object.assign(event,result);
            for (const item of [...agendaEvents,...monthEvents].filter(item => item.id === event.id)) Object.assign(item,result);
            picker?.remove();
            action.hidden = false;
            action.textContent = actionLabel();
            row.classList.toggle('is-joined',result.joined);
            count.textContent = signupSummary();
          } catch (error) {
            if (picker?.isConnected) picker.querySelector('[role=status]').textContent=error.message;
            else status.textContent = error.message;
          } finally {
            action.disabled = false;
          }
        }
        const action = canSignup ? button(actionLabel(),async () => {
          if (!isRaid || event.joined || !signupChoices) return saveSignup();
          const {active,characters,specs} = await signupChoices();
          if (!characters.length) return openRaid(event.id,true);
          picker = make('form',undefined,'calendar-signup');
          const character = make('select'), spec = make('select');
          for (const player of characters) character.add(new Option(player.name+' · '+player.class_name,player.name));
          if (active) character.value=active;
          function updateSpecs() {
            const player=characters[character.selectedIndex];
            spec.replaceChildren();
            for (const [name,role] of specs[player.class_name] || []) {
              spec.add(new Option(name+' · '+(name===player.spec ? player.role : role),name));
            }
            if ([...spec.options].some(o=>o.value===player.spec)) spec.value=player.spec;
            else spec.add(new Option('Saved role · '+player.role,'',true,true),0);
          }
          character.onchange=updateSpecs;
          updateSpecs();
          const cancel=button('Cancel',()=>{picker.remove();action.hidden=false;action.focus();});
          const confirm=make('button',actionLabel()==='Join waitlist'?'Confirm waitlist':'Confirm signup');
          confirm.type='submit';
          picker.append(field('Character',character),field('Specialization',spec),cancel,confirm);
          const feedback=make('span');
          feedback.setAttribute('role','status');
          picker.append(feedback);
          picker.onsubmit=async e=>{
            e.preventDefault();
            confirm.disabled=cancel.disabled=true;
            await saveSignup({character:character.value,spec:spec.value});
            confirm.disabled=cancel.disabled=false;
            if (action.hidden) spec.focus(); else action.focus();
          };
          action.hidden=true;
          row.append(picker);
          character.focus();
        }) : isRaid ? button('View raid',()=>openRaid(event.id,false)) : null;
        const row = make('article',undefined,'guild-event-row');
        row.style.setProperty('--event-color',eventTypes[event.type]);
        const main=make('div',undefined,'guild-event-main');
        main.append(name,time);
        const footer=make('div',undefined,'guild-event-footer');
        footer.append(count);
        row.classList.toggle('is-joined',Boolean(event.joined));
        if (!agendaOnly && isRaid && Object.hasOwn(raidInstances,event.instance)) {
          const artwork=make('img',undefined,'calendar-art');
          artwork.alt=''; artwork.loading='lazy'; artwork.src='/assets/raid-'+event.instance+'.webp';
          artwork.onerror=()=>artwork.remove();
          row.append(artwork);
        }
        row.append(main,footer);
        if (event.flyer_signups?.length) {
          const people = make('details',undefined,'guild-event-signups');
          people.append(make('summary','Flyer sign-ups'));
          const names = make('ul');
          for (const player of event.flyer_signups) {
            names.append(make('li',[player.character,player.className,player.spec,player.role,player.status].filter(Boolean).join(' · ')));
          }
          people.append(names);
          row.append(people);
        }
        const actions = make('div',undefined,'guild-event-actions');
        if (event.flyer_id) {
          const flyer = flyerLink(event,'text-link guild-event-flyer-link','Share event');
          flyer.setAttribute('aria-label','Share event: '+event.title);
          actions.append(flyer);
        }
        if (action) actions.append(action);
        if (!agendaOnly && event.is_recurring && event.team_id) {
          const schedule = make('a','Team schedule');
          schedule.href = '/?'+new URLSearchParams({tool:'raid',view:'raiding',team:event.team_id,section:'schedule'});
          actions.append(schedule);
        }
        if (event.organizer && !event.is_recurring) {
          const edit = button('Edit event',()=>openForm(event,edit),'Edit '+event.title);
          actions.append(edit);
        }
        if (!agendaOnly && event.organizer && event.type !== 'Raid') {
          const remove = button('Delete event',async () => {
            if (!await showSolsticeDialog({
              title:'Delete event?', message:'“'+event.title+'” and its sign-ups will be deleted for this occurrence.',
              confirmLabel:'Delete event', danger:true,
            }) || !remove.isConnected) return;
            remove.disabled = true;
            if (action) action.disabled = true;
            status.textContent = '';
            try {
              await request('',{action:'delete',id:event.id});
              agendaEvents = agendaEvents.filter(item => item.id !== event.id);
              monthEvents = monthEvents.filter(item => item.id !== event.id);
              drawAgenda();
              drawCalendar();
              heading.focus();
              await load(true);
              if (!status.textContent) status.textContent = 'Event deleted.';
            } catch (error) {
              status.textContent = error.message;
            } finally {
              remove.disabled = false;
              if (action) action.disabled = false;
            }
          },'Delete '+event.title);
          remove.className = 'raid-control-danger';
          actions.append(remove);
        }
        if (actions.childNodes.length) footer.append(actions);
        section.append(row);
      }
      rows.append(section);
    }
    if (!events.length && !status.textContent) rows.append(make('p',selected === null ? 'No upcoming events.' : 'No events scheduled for this date.'));
  }

  function firstVisibleDay() {
    return addDays(month,-((month.getDay()+6)%7));
  }
  function drawCalendar() {
    monthTitle.replaceChildren(tablerIcon('calendar-event'),document.createTextNode(monthLabel.format(month)));
    days.replaceChildren();
    const first = firstVisibleDay();
    const groups = groupsFor(monthEvents);
    const cells = Math.ceil(((month.getDay()+6)%7 + new Date(month.getFullYear(),month.getMonth()+1,0).getDate())/7)*7;
    for (let index = 0; index < cells; index++) {
      const date = addDays(first,index);
      const events = groups.get(+date) ?? [];
      const day = button(String(date.getDate()),() => {
        selected = +date;
        drawAgenda();
        drawCalendar();
        days.children[index].children[0].focus();
        if (!agendaOnly && matchMedia('(max-width:1050px)').matches) heading.scrollIntoView({block:'nearest'});
      },dayLabel.format(date)+(events.length ? ', '+events.map(event => event.title).join(', ') : ''));
      day.replaceChildren(make('span',String(date.getDate()),'guild-calendar-date'));
      day.classList.toggle('outside-month',date.getMonth() !== month.getMonth());
      day.setAttribute('aria-pressed',String(+date === selected));
      if (+date === +today) day.setAttribute('aria-current','date');
      const cell = make('div',undefined,'guild-calendar-cell');
      const previews = make('span',undefined,'guild-calendar-previews');
      for (const event of events.slice(0,2)) {
        const preview = flyerLink(event,'guild-calendar-preview');
        preview.title = event.title;
        preview.style.setProperty('--event-color',eventTypes[event.type]);
        previews.append(preview);
      }
      if (events.length > 2) previews.append(make('span','+'+(events.length-2)+' more','guild-calendar-more'));
      cell.append(day,previews);
      days.append(cell);
    }
  }

  async function load(refreshAgenda) {
    const current = ++revision;
    today = dayAt(new Date());
    if (refreshAgenda) agendaLoaded = false;
    const fetchRange = async (from, to) => {
      const query = new URLSearchParams({from:from.toISOString()});
      if (to) query.set('to',to.toISOString());
      else query.set('upcoming','all');
      return (await request('?'+query)).events;
    };
    const first = firstVisibleDay();
    const endOfCalendar = addDays(first,42);
    drawCalendar();
    status.textContent = 'Loading events…';
    const [nextMonth,nextAgenda] = await Promise.allSettled([
      fetchRange(first,endOfCalendar),
      agendaLoaded ? agendaEvents : fetchRange(today),
    ]);
    if (current !== revision) return;
    if (nextMonth.status === 'fulfilled') monthEvents = nextMonth.value;
    if (nextAgenda.status === 'fulfilled') {
      agendaEvents = nextAgenda.value;
      agendaLoaded = true;
    }
    const failure = [nextMonth,nextAgenda].find(result => result.status === 'rejected');
    status.textContent = '';
    if (failure) {
      status.append(failure.reason.message+' ',button('Retry',()=>load(true)));
    }
    loading = false;
    drawCalendar();
    drawAgenda();
  }
  load(true);
  return () => openForm();
}
