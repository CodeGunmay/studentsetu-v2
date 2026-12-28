import { useState } from 'react';
import { ArrowUpDown, ClipboardList, SearchX, Trophy, Users, Users2 } from 'lucide-react';
import api from '../api';
import { useApp } from '../context/AppContext';
import { useAsync, useDebounced } from '../lib/hooks';
import { deadlineSoon, TEAM_STYLE } from '../lib/format';
import { SearchBar, TopBar } from '../ui/Chrome';
import Button from '../ui/Button';
import BottomSheet from '../ui/BottomSheet';
import { Fab } from '../ui/BottomNav';
import { PickRow, Segmented } from '../ui/Inputs';
import { SkillChips, TeamCard, TeamTypeTag } from '../ui/Cards';
import { EmptyState, ErrorState, ListSkeleton } from '../ui/States';
import PullRefresh from '../ui/PullRefresh';
import Avatar from '../ui/Avatar';

const TYPES = [
  { value: 'all', label: 'All' },
  { value: 'hackathon', label: 'Hackathons' },
  { value: 'pbl', label: 'Project' },
  { value: 'study', label: 'Study groups' },
];

const SORTS = [
  { value: 'match', chip: 'Best match', label: 'Best match', hint: 'Skills you already have, closing soonest first' },
  { value: 'new', chip: 'Newest', label: 'Newest first', hint: 'What was posted last' },
  { value: 'deadline', chip: 'Deadline soon', label: 'Deadline first', hint: 'Teams closing soonest on top' },
];

/**
 * Team Up — academic teams only. Browse what is open, or manage the ones you posted.
 * Only reachable when the feature is enabled, so nothing here has to hide itself.
 */
export default function Teams({ type = 'all', tab: initialTab = 'browse' } = {}) {
  const { push, version, user } = useApp();
  const [tab, setTab] = useState(initialTab);
  const [q, setQ] = useState('');
  const [teamType, setTeamType] = useState(TYPES.some((t) => t.value === type) ? type : 'all');
  const [sort, setSort] = useState('match');
  const [sortSheet, setSortSheet] = useState(false);
  const debounced = useDebounced(q, 260);

  const browse = useAsync(
    () => api.getTeams({ type: teamType, q: debounced.trim(), sort }),
    [teamType, debounced, sort, version]
  );
  const mine = useAsync(() => api.getMyTeams(), [version]);

  const sortChip = SORTS.find((o) => o.value === sort)?.chip || 'Best match';
  const rows = browse.data?.teams || [];
  const filtersOn = Boolean(debounced.trim()) || teamType !== 'all';

  return (
    <div className="flex h-full flex-col bg-canvas dark:bg-slate-950">
      <TopBar title="Team Up" subtitle="Hackathons · Project · study groups" />

      <div className="screen-pad pt-2">
        <Segmented
          size="sm"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'browse', label: 'Open teams', icon: Users },
            { value: 'mine', label: 'My teams', icon: Users2, badge: mine.data?.pendingCount || undefined },
          ]}
        />
      </div>

      <div className="relative min-h-0 flex-1">
        {tab === 'browse' ? (
          <PullRefresh onRefresh={browse.reload}>
            <div className="min-h-full pb-28">
              <div className="screen-pad space-y-3 pt-2">
                <SearchBar value={q} onChange={setQ} placeholder="Search teams — try “DBMS”" />
                <div className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4">
                  {TYPES.map((t) => {
                    const active = teamType === t.value;
                    const style = TEAM_STYLE[t.value];
                    return (
                      <button
                        key={t.value}
                        type="button"
                        onClick={() => setTeamType(t.value)}
                        aria-pressed={active}
                        className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold transition active:scale-95 ${
                          active
                            ? style
                              ? `${style.chip} ring-2`
                              : 'bg-brand-600 text-white shadow-lift'
                            : 'bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'
                        }`}
                      >
                        {t.value === 'hackathon' ? <Trophy size={13} /> : t.value === 'pbl' ? <ClipboardList size={13} /> : null}
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 screen-pad">
                {browse.loading ? (
                  <ListSkeleton rows={4} />
                ) : browse.error ? (
                  <ErrorState message={browse.error.message} onRetry={browse.reload} />
                ) : (
                  <>
                    <div className="mb-2.5 flex items-end justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white">
                          {rows.length} team{rows.length === 1 ? '' : 's'} open
                        </h2>
                        <p className="mt-0.5 truncate text-[12px] muted">
                          {debounced.trim() ? `for “${debounced.trim()}”` : user?.openToTeams ? 'Ranked against your skills and free time' : 'All open posts — turn on “Open to teams” to get matches'}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {filtersOn && (
                          <button
                            type="button"
                            onClick={() => {
                              setQ('');
                              setTeamType('all');
                            }}
                            className="inline-flex min-h-11 items-center rounded-full px-3 text-[12.5px] font-bold text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                          >
                            Clear
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSortSheet(true)}
                          aria-label="Sort teams"
                          className="inline-flex min-h-11 items-center gap-1 rounded-full bg-slate-100 px-3 text-[12.5px] font-bold text-slate-700 ring-1 ring-slate-200 transition active:scale-95 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700"
                        >
                          <ArrowUpDown size={12} /> {sortChip}
                        </button>
                      </div>
                    </div>

                    {rows.length ? (
                      <div className="space-y-3 animate-fade-up">
                        {rows.map((team) => (
                          <TeamCard key={team.id} team={team} onOpen={() => push('team', { id: team.id })} />
                        ))}
                      </div>
                    ) : (
                      <EmptyState
                        icon={SearchX}
                        title="No team is looking right now"
                        message={
                          debounced.trim() || teamType !== 'all'
                            ? 'Nothing matches these filters. Clear them, or post what you need — students see it immediately.'
                            : 'Nobody has posted a team yet. Be the first and the rest will find you.'
                        }
                        actionLabel="Post a team"
                        onAction={() => push('postTeam')}
                        secondaryLabel={filtersOn ? 'Clear filters' : undefined}
                        onSecondary={filtersOn ? () => { setQ(''); setTeamType('all'); } : undefined}
                      />
                    )}
                  </>
                )}
              </div>
            </div>
          </PullRefresh>
        ) : (
          <PullRefresh onRefresh={mine.reload}>
            <div className="min-h-full pb-28 pt-2">
              {mine.loading ? (
                <div className="screen-pad">
                  <ListSkeleton rows={2} />
                </div>
              ) : mine.error ? (
                <div className="screen-pad">
                  <ErrorState message={mine.error.message} onRetry={mine.reload} />
                </div>
              ) : mine.data?.teams?.length ? (
                <div className="screen-pad space-y-3">
                  {mine.data.teams.map((team) => (
                    <MyTeamCard key={team.id} team={team} onOpen={() => push('team', { id: team.id })} />
                  ))}
                </div>
              ) : (
                <div className="screen-pad">
                  <EmptyState
                    icon={Users}
                    title="You have not posted a team"
                    message="Post one and it shows up in matching for every student who is open to teams. You can close it any time."
                    actionLabel="Post a team"
                    onAction={() => push('postTeam')}
                  />
                </div>
              )}
            </div>
          </PullRefresh>
        )}
      </div>

      <Fab onClick={() => push('postTeam')} label="Post a team">Post a team</Fab>

      <BottomSheet open={sortSheet} title="Sort teams" onClose={() => setSortSheet(false)}>
        <div className="space-y-2">
          {SORTS.map((o) => (
            <PickRow
              key={o.value}
              title={o.label}
              subtitle={o.hint}
              selected={sort === o.value}
              onClick={() => {
                setSort(o.value);
                setSortSheet(false);
              }}
            />
          ))}
        </div>
      </BottomSheet>
    </div>
  );
}

/** One of my posts, with the queue on it. */
function MyTeamCard({ team, onOpen }) {
  const soon = deadlineSoon(team.deadline);
  return (
    <div className="card overflow-hidden">
      <button type="button" onClick={onOpen} className="block w-full p-3 text-left">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 text-[14.5px] font-bold leading-snug tracking-tight text-slate-900 dark:text-white">{team.title}</h3>
          <TeamTypeTag type={team.type} size="xs" />
        </div>
        <p className="mt-1 text-[12px] font-semibold muted">
          {team.filled} of {team.spots} in · {team.spotsLeft} spot{team.spotsLeft === 1 ? '' : 's'} left
          {team.closed ? ' · closed' : ''}
          {soon && !team.closed ? ` · ${soon}` : ''}
        </p>
        {!!(team.skills || []).length && (
          <div className="mt-2">
            <SkillChips skills={team.skills} />
          </div>
        )}
      </button>
      <div className="flex items-center gap-2 border-t hairline bg-slate-50/70 p-2.5 dark:bg-slate-900/40">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {(team.applicants || []).slice(0, 4).map((a) => (
            <span key={a.id} title={a.other?.name}>
              <Avatar name={a.other?.name} color={a.other?.color} size="xs" ring={false} />
            </span>
          ))}
          <span className="truncate text-[12px] font-semibold muted">
            {team.pendingCount ? `${team.pendingCount} waiting on you` : team.applicants?.length ? 'Everyone answered' : 'No applications yet'}
          </span>
        </div>
        <Button size="sm" variant={team.pendingCount ? 'primary' : 'outline'} onClick={onOpen}>
          {team.pendingCount ? `Review ${team.pendingCount}` : 'Open'}
        </Button>
      </div>
    </div>
  );
}
