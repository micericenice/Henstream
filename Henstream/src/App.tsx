import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { REIWA_TRACKS } from './data/tracks';
import type { Track, ReiwaSeries, TrackCategory } from './types/music';
import { formatDuration } from './utils/formatTime';

const SERIES_LIST: ReiwaSeries[] = [
  'Zero-One',
  'Saber',
  'Revice',
  'Geats',
  'Gotchard',
  'Gavv',
  'Zeztz',
  'My-Th',
];

const CATEGORIES: TrackCategory[] = [
  'Opening',
  'Insert Song',
  'Character Song',
  'OST',
];

function pickRandomTrack(tracks: Track[]): Track {
  return tracks[Math.floor(Math.random() * tracks.length)];
}

export default function App() {
  const [selectedSeries, setSelectedSeries] = useState<ReiwaSeries | 'All'>('All');
  const [selectedCategory, setSelectedCategory] = useState<TrackCategory | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentTrack, setCurrentTrack] = useState<Track>(REIWA_TRACKS[0]);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [volume, setVolume] = useState<number>(80);
  const [isShuffle, setIsShuffle] = useState<boolean>(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('all');
  

  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const filteredTracks = useMemo(
    () =>
      REIWA_TRACKS.filter((track) => {
        const matchesSeries =
          selectedSeries === 'All' || track.series === selectedSeries;
        const matchesCategory =
          selectedCategory === 'All' || track.category === selectedCategory;
        const query = searchQuery.toLowerCase().trim();
        const matchesSearch =
          query === '' ||
          track.title.toLowerCase().includes(query) ||
          track.artist.toLowerCase().includes(query) ||
          track.series.toLowerCase().includes(query);
        return matchesSeries && matchesCategory && matchesSearch;
      }),
    [selectedSeries, selectedCategory, searchQuery]
  );

  const sendYouTubeCommand = useCallback(
    (func: string, args: unknown[] = []) => {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        '*'
      );
    },
    []
  );

  const handleNext = useCallback(
    (isAutoAdvance = false) => {
      const activeList =
        filteredTracks.length > 0 ? filteredTracks : REIWA_TRACKS;

      // If a song ended naturally and Repeat One is active, restart current track
      if (isAutoAdvance && repeatMode === 'one') {
        setCurrentTime(0);
        sendYouTubeCommand('seekTo', [0, true]);
        sendYouTubeCommand('playVideo');
        return;
      }

      // Shuffle mode: pick a different random track from the active playlist
      if (isShuffle && activeList.length > 1) {
        const otherTracks = activeList.filter((t) => t.id !== currentTrack.id);
        setCurrentTrack(pickRandomTrack(otherTracks));
        setCurrentTime(0);
        setIsPlaying(true);
        return;
      }

      const currentIndex = activeList.findIndex((t) => t.id === currentTrack.id);
      const isLastTrack = currentIndex === activeList.length - 1;

      // If Repeat is Off and we're at the end of the playlist, stop cleanly
      if (isAutoAdvance && repeatMode === 'off' && isLastTrack) {
        setIsPlaying(false);
        setCurrentTime(0);
        sendYouTubeCommand('pauseVideo');
        return;
      }

      const nextIndex =
        currentIndex === -1 ? 0 : (currentIndex + 1) % activeList.length;
      setCurrentTrack(activeList[nextIndex]);
      setCurrentTime(0);
      setIsPlaying(true);
    },
    [
      filteredTracks,
      isShuffle,
      currentTrack,
      repeatMode,
      sendYouTubeCommand,
    ]
  );

  const handlePrev = () => {
    if (currentTime > 3) {
      setCurrentTime(0);
      sendYouTubeCommand('seekTo', [0, true]);
      return;
    }
    const activeList = filteredTracks.length > 0 ? filteredTracks : REIWA_TRACKS;
    const currentIndex = activeList.findIndex((t) => t.id === currentTrack.id);
    const prevIndex =
      currentIndex <= 0 ? activeList.length - 1 : currentIndex - 1;
    setCurrentTrack(activeList[prevIndex]);
    setCurrentTime(0);
    setIsPlaying(true);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = Number(e.target.value);
    setCurrentTime(newTime);
    sendYouTubeCommand('seekTo', [newTime, true]);
  };

  useEffect(() => {
    if (isPlaying) {
      sendYouTubeCommand('playVideo');
    } else {
      sendYouTubeCommand('pauseVideo');
    }
  }, [isPlaying, currentTrack, sendYouTubeCommand]);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setCurrentTime((prev) => {
        if (prev + 1 >= currentTrack.duration) {
          handleNext(true);
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isPlaying, currentTrack.duration, handleNext]);

  const handleSelectTrack = (track: Track) => {
    if (currentTrack.id === track.id) {
      setIsPlaying(!isPlaying);
    } else {
      setCurrentTrack(track);
      setCurrentTime(0);
      setIsPlaying(true);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVolume = Number(e.target.value);
    setVolume(newVolume);
    sendYouTubeCommand('setVolume', [newVolume]);
  };

  return (
    <div className="h-screen bg-black text-white flex flex-col select-none">
      <div className="fixed -left-[9999px] -top-[9999px] w-px h-px overflow-hidden pointer-events-none">
        <iframe
          ref={iframeRef}
          key={currentTrack.youtubeUrl}
          src={`https://www.youtube.com/embed/${currentTrack.youtubeUrl}?enablejsapi=1&autoplay=${isPlaying ? 1 : 0}&controls=0`}
          title={currentTrack.title}
          allow="autoplay; encrypted-media"
        />
      </div>

      {/* Top Section: Sidebar + Main Content */}
      <div className="flex-1 flex overflow-hidden p-2 gap-2">
        <aside className="w-64 bg-zinc-900 rounded-lg p-4 flex flex-col gap-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-emerald-400">
              HENSTREAM
            </h1>
            <p className="text-xs text-zinc-400">Reiwa Rider Sound Archive</p>
          </div>

          <nav className="flex flex-col gap-1">
            <p className="text-xs font-semibold uppercase text-zinc-400 mb-2">
              Reiwa Series
            </p>
            <button
              onClick={() => setSelectedSeries('All')}
              className={`text-left px-3 py-2 rounded-md text-sm font-medium transition ${
                selectedSeries === 'All'
                  ? 'bg-zinc-800 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              All Reiwa Riders
            </button>
            {SERIES_LIST.map((series) => (
              <button
                key={series}
                onClick={() => setSelectedSeries(series)}
                className={`text-left px-3 py-2 rounded-md text-sm font-medium transition ${
                  selectedSeries === series
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Kamen Rider {series}
              </button>
            ))}
          </nav>
        </aside>

        <main className="flex-1 bg-zinc-900 rounded-lg overflow-y-auto">
          <div
            className="p-6 pb-8 transition-colors duration-500"
            style={{
              background: `linear-gradient(to bottom, ${currentTrack.accentColor}44, #18181b)`,
            }}
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"> {/* <----- added here */}
              <div> {/* <----- added here */}
                <span className="text-xs uppercase tracking-widest text-zinc-300">
                  Playlist
                </span>
                <h2 className="text-4xl font-extrabold mt-1">
                  {selectedSeries === 'All'
                    ? 'Complete Reiwa Discography'
                    : `Kamen Rider ${selectedSeries}`}
                </h2>
              </div> {/* <----- added here */}

              {/* <----- added here: Live Search Input with Clear Button */}
              <div className="relative w-full sm:w-72">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search songs, artists, riders..."
                  className="w-full bg-zinc-950/70 border border-zinc-700/80 text-sm text-white placeholder-zinc-400 rounded-full pl-4 pr-9 py-2 focus:outline-none focus:border-emerald-400 transition"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-400 hover:text-white"
                    title="Clear search"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div> {/* <----- added here */}

            {/* Category Filter Pills */}
            <div className="flex flex-wrap gap-2 mt-4">
              {(['All', ...CATEGORIES] as const).map((category) => (
                <button
                  key={category}
                  onClick={() => setSelectedCategory(category)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                    selectedCategory === category
                      ? 'bg-emerald-400 text-black'
                      : 'bg-zinc-800/80 text-zinc-300 hover:bg-zinc-700'
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>

          {/* Tracklist + Empty State */}
          <div className="px-6 pb-6 flex flex-col divide-y divide-zinc-800">
            {filteredTracks.length === 0 ? (
              <div className="py-12 text-center text-zinc-400">
                <p className="text-sm font-medium">
                  No {selectedCategory !== 'All' ? selectedCategory : ''} tracks added for{' '}
                  {selectedSeries === 'All' ? 'Reiwa Riders' : `Kamen Rider ${selectedSeries}`} yet.
                </p>

                <button
            onClick={() => {
              setSelectedSeries('All');
              setSelectedCategory('All');
              setSearchQuery('');
            }}
            className="mt-4 px-4 py-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-semibold transition"
          >
            Reset Filters
          </button>
              </div>
            ) : (
              filteredTracks.map((track, index) => {
                const isCurrent = currentTrack.id === track.id;
                return (
                  <div
                    key={track.id}
                    onClick={() => handleSelectTrack(track)}
                    className="flex items-center justify-between py-3 px-4 hover:bg-zinc-800/60 rounded-md cursor-pointer transition"
                  >
                    <div className="flex items-center gap-4">
                      <span className="w-5 text-sm text-zinc-400">
                        {isCurrent && isPlaying ? '▶' : index + 1}
                      </span>
                      <img
                        src={track.coverArtUrl}
                        alt={track.title}
                        className="w-10 h-10 rounded object-cover"
                      />
                      <div>
                        <p
                          className={`font-medium ${
                            isCurrent ? 'text-emerald-400' : 'text-white'
                          }`}
                        >
                          {track.title}
                        </p>
                        <p className="text-xs text-zinc-400">{track.artist}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-6">
                      <span className="text-xs px-2 py-1 rounded bg-zinc-800 text-zinc-300">
                        {track.category}
                      </span>
                      <span className="text-sm text-zinc-400 w-12 text-right">
                        {formatDuration(track.duration)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </main>
      </div>

      <footer className="h-24 bg-zinc-950 border-t border-zinc-800 px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 w-1/3 min-w-0">
          <img
            src={currentTrack.coverArtUrl}
            alt={currentTrack.title}
            className="w-12 h-12 rounded object-cover"
          />
          <div className="truncate">
            <p className="text-sm font-semibold truncate">{currentTrack.title}</p>
            <p className="text-xs text-zinc-400 truncate">{currentTrack.artist}</p>
          </div>
        </div>

        <div className="flex flex-col items-center gap-2 w-1/3 max-w-md">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setIsShuffle((prev) => !prev)}
              title={isShuffle ? 'Shuffle: On' : 'Shuffle: Off'}
              className={`text-sm transition relative ${
                isShuffle ? 'text-emerald-400' : 'text-zinc-400 hover:text-white'
              }`}
            >
              🔀
              {isShuffle && (
                <span className="block w-1 h-1 rounded-full bg-emerald-400 mx-auto mt-0.5" />
              )}
            </button>

            <button
              onClick={handlePrev}
              className="text-zinc-400 hover:text-white text-sm transition"
            >
              ⏮
            </button>
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className="bg-white text-black font-bold px-5 py-1.5 rounded-full text-sm hover:scale-105 transition"
            >
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              onClick={() => handleNext()}
              className="text-zinc-400 hover:text-white text-sm font-semibold transition"
              title="Next"
            >
              ⏭
            </button>

            <button
              onClick={() =>
                setRepeatMode((prev) =>
                  prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'
                )
              }
              title={`Repeat: ${repeatMode.toUpperCase()}`}
              className={`text-sm transition relative ${
                repeatMode !== 'off' ? 'text-emerald-400' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {repeatMode === 'one' ? '🔂' : '🔁'}
              {repeatMode !== 'off' && (
                <span className="block w-1 h-1 rounded-full bg-emerald-400 mx-auto mt-0.5" />
              )}
            </button>
          </div>

          <div className="w-full flex items-center gap-2 text-xs text-zinc-400">
            <span className="w-10 text-right">{formatDuration(currentTime)}</span>
            <input
              type="range"
              min={0}
              max={currentTrack.duration}
              value={currentTime}
              onChange={handleSeek}
              className="flex-1 h-1 bg-zinc-700 rounded-lg accent-emerald-400 cursor-pointer"
            />
            <span className="w-10">{formatDuration(currentTrack.duration)}</span>
          </div>
        </div>

        <div className="w-1/3 flex items-center justify-end gap-3">
          <span className="text-xs text-zinc-400 hidden sm:inline">
            {currentTrack.series} • {currentTrack.category}
          </span>
          <span className="text-xs text-zinc-400">🔊</span>
          <input
            type="range"
            min={0}
            max={100}
            value={volume}
            onChange={handleVolumeChange}
            className="w-24 h-1 bg-zinc-700 rounded-lg accent-emerald-400 cursor-pointer"
          />
        </div>
      </footer>
    </div>
  );
}