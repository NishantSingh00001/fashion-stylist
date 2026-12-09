import type { Archetype, Build, Category, Subtype } from '@/engine'

export const BUILDS: { id: Build; label: string }[] = [
  { id: 'slim', label: 'Slim' },
  { id: 'athletic', label: 'Athletic' },
  { id: 'average', label: 'Average' },
  { id: 'broad', label: 'Broad' },
  { id: 'curvy', label: 'Curvy' },
  { id: 'plus', label: 'Plus' },
]

export const ARCHETYPES: { id: Archetype; label: string }[] = [
  { id: 'minimalist', label: 'Minimalist' },
  { id: 'streetwear', label: 'Streetwear' },
  { id: 'preppy', label: 'Preppy' },
  { id: 'smart', label: 'Smart' },
  { id: 'relaxed', label: 'Relaxed' },
]

export const COLORS: { name: string; hex: string }[] = [
  { name: 'White', hex: '#f5f5f2' },
  { name: 'Black', hex: '#1c1c1c' },
  { name: 'Grey', hex: '#8e9093' },
  { name: 'Navy', hex: '#1f2a44' },
  { name: 'Denim blue', hex: '#4a6786' },
  { name: 'Olive', hex: '#5b6340' },
  { name: 'Tan', hex: '#b08d62' },
  { name: 'Burgundy', hex: '#6b2434' },
  { name: 'Red', hex: '#b3262e' },
  { name: 'Green', hex: '#2f6b4f' },
]

export const PIECE_GROUPS: { label: string; category: Category; items: Subtype[] }[] = [
  { label: 'Tops', category: 'top', items: ['tshirt', 'henley', 'polo', 'shirt', 'oxford_shirt', 'dress_shirt', 'sweater', 'hoodie'] },
  { label: 'Bottoms', category: 'bottom', items: ['jeans', 'chinos', 'trousers', 'cargo', 'joggers', 'shorts'] },
  { label: 'Jackets', category: 'outerwear', items: ['overshirt', 'denim_jacket', 'bomber', 'leather_jacket', 'cardigan', 'blazer', 'coat'] },
  { label: 'Shoes', category: 'shoes', items: ['sneakers', 'boots', 'loafers', 'derbies', 'oxfords', 'sandals'] },
]

export const subtypeLabel = (s: Subtype) => s.replaceAll('_', ' ')

export const FORMALITY_WORDS = ['Athleisure', 'Casual', 'Smart casual', 'Dressy', 'Formal']
