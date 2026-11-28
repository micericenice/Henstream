export type ReiwaSeries = 
| 'Zero-One'
| 'Saber'
| 'Revice'
| 'Geats'
| 'Gotchard'
| 'Gavv'
| 'Zeztz'
| 'My-Th';

export type TrackCategory =
| 'Opening'
| 'Insert Song'
| 'Character Song'
| 'OST'
| 'Others';

export interface Track {
  id: string;
  title: string;
  artist: string;
  series: ReiwaSeries;
  category: TrackCategory;
  releaseDate: string; // ISO format date string
  duration: number; // Duration in seconds
  album?: string; // Optional album name
  youtubeUrl: string; // URL to the audio file
  coverArtUrl?: string; // Optional URL for cover art
  accentColor?: string; // Optional accent color for UI representation
}
