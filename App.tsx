import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

type PokemonDetails = {
  name: string;
  id: string;
  image: string;
  types: string[];
  category: string;
  description: string;
  weight: number;
  height: number;
  abilities: string[];
  stats: PokemonStat[];
};

type PokemonPreview = {
  name: string;
  id: string;
  image: string;
};

type PokemonListItem = {
  name: string;
  url: string;
};

type PokemonStat = {
  name: string;
  value: number;
};

type EvolutionChainNode = {
  species: {
    name: string;
    url: string;
  };
  evolves_to: EvolutionChainNode[];
};

const typeColors: Record<string, string> = {
  normal: '#8a7f6e',
  fire: '#b73425',
  water: '#2874b9',
  electric: '#d6a70b',
  grass: '#40894a',
  ice: '#4d9aab',
  fighting: '#8f2c21',
  poison: '#743f97',
  ground: '#956827',
  flying: '#5d6fb8',
  psychic: '#bd3a68',
  bug: '#697d24',
  rock: '#7d642d',
  ghost: '#4f3e87',
  dragon: '#5a3eb2',
  dark: '#4c3426',
  steel: '#66707d',
  fairy: '#b74d82',
};

const statLabels: Record<string, string> = {
  hp: 'Hp',
  attack: 'Atk',
  defense: 'Def',
  'special-attack': 'S.Atk',
  'special-defense': 'S.Def',
  speed: 'Spe',
};

const masterBallImage = require('./assets/masterball.png');

export default function App() {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<PokemonDetails | null>(null);
  const [previousEvolutions, setPreviousEvolutions] = useState<PokemonPreview[]>([]);
  const [nextEvolutions, setNextEvolutions] = useState<PokemonPreview[]>([]);
  const [allPokemons, setAllPokemons] = useState<PokemonPreview[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    async function fetchPokemonNames() {
      try {
        const response = await fetch('https://pokeapi.co/api/v2/pokemon?limit=1302');
        const data: { results: PokemonListItem[] } = await response.json();

        setAllPokemons(
          data.results.map((pokemon) => {
            const id = extractIdFromUrl(pokemon.url);

            return {
              name: pokemon.name,
              id,
              image: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`,
            };
          })
        );
      } catch {
        setAllPokemons([]);
      }
    }

    fetchPokemonNames();
  }, []);

  function extractIdFromUrl(url: string) {
    return url.split('/').filter(Boolean).pop() || '';
  }

  function formatText(value: string) {
    return value
      .replace(/-/g, ' ')
      .split(' ')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  function pokemonFromSpecies(node: EvolutionChainNode): PokemonPreview {
    const name = node.species.name;
    const id = extractIdFromUrl(node.species.url);
    const image = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;

    return { name, id, image };
  }

  function findEvolutionPath(
    node: EvolutionChainNode,
    targetName: string,
    path: PokemonPreview[] = []
  ): PokemonPreview[] | null {
    const nextPath = [...path, pokemonFromSpecies(node)];

    if (node.species.name === targetName) {
      return nextPath;
    }

    for (const child of node.evolves_to) {
      const foundPath = findEvolutionPath(child, targetName, nextPath);

      if (foundPath) {
        return foundPath;
      }
    }

    return null;
  }

  function collectDescendants(
    node: EvolutionChainNode,
    targetName: string
  ): PokemonPreview[] | null {
    if (node.species.name === targetName) {
      const descendants: PokemonPreview[] = [];

      function traverse(childNode: EvolutionChainNode) {
        descendants.push(pokemonFromSpecies(childNode));
        childNode.evolves_to.forEach((child) => traverse(child));
      }

      node.evolves_to.forEach((child) => traverse(child));
      return descendants;
    }

    for (const child of node.evolves_to) {
      const descendants = collectDescendants(child, targetName);

      if (descendants) {
        return descendants;
      }
    }

    return null;
  }

  function getFlavorText(speciesData: any) {
    const entry =
      speciesData.flavor_text_entries.find((item: any) => item.language.name === 'pt-BR') ||
      speciesData.flavor_text_entries.find((item: any) => item.language.name === 'pt') ||
      speciesData.flavor_text_entries.find((item: any) => item.language.name === 'en');

    return (
      entry?.flavor_text.replace(/\f|\n|\r/g, ' ') ||
      'Descricao nao disponivel para este Pokemon.'
    );
  }

  function getCategory(speciesData: any) {
    const genus =
      speciesData.genera.find((item: any) => item.language.name === 'pt-BR') ||
      speciesData.genera.find((item: any) => item.language.name === 'pt') ||
      speciesData.genera.find((item: any) => item.language.name === 'en');

    return genus?.genus || 'Pokemon';
  }

  function clearPokemon(messageText: string) {
    setSelected(null);
    setPreviousEvolutions([]);
    setNextEvolutions([]);
    setShowDetail(false);
    setShowSuggestions(false);
    setMessage(messageText);
  }

  async function loadPokemon(nameOrId: string, revealDetail = false) {
    const q = nameOrId.trim().toLowerCase();

    if (!q) {
      clearPokemon('Digite o nome ou numero de um Pokemon para buscar.');
      return;
    }

    setLoading(true);
    setMessage('');
    setShowSuggestions(false);
    setShowDetail(revealDetail);

    try {
      const resp = await fetch(`https://pokeapi.co/api/v2/pokemon/${q}`);

      if (!resp.ok) {
        clearPokemon('Pokemon nao encontrado. Tente outro nome ou numero.');
        return;
      }

      const pokemonData = await resp.json();
      const id = String(pokemonData.id);
      const officialImage = pokemonData.sprites.other?.['official-artwork']?.front_default;
      const image =
        officialImage ||
        pokemonData.sprites.front_default ||
        `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;

      const speciesResp = await fetch(pokemonData.species.url);
      const speciesData = await speciesResp.json();

      const evoResp = await fetch(speciesData.evolution_chain.url);
      const evoData = await evoResp.json();
      const evolutionPath = findEvolutionPath(evoData.chain, speciesData.name) || [];
      const descendants = collectDescendants(evoData.chain, speciesData.name) || [];

      setSelected({
        name: pokemonData.name,
        id,
        image,
        types: pokemonData.types.map((item: any) => item.type.name),
        category: getCategory(speciesData),
        description: getFlavorText(speciesData),
        weight: pokemonData.weight / 10,
        height: pokemonData.height / 10,
        abilities: pokemonData.abilities.map((item: any) => item.ability.name),
        stats: pokemonData.stats.map((item: any) => ({
          name: item.stat.name,
          value: item.base_stat,
        })),
      });
      setPreviousEvolutions(evolutionPath.slice(0, -1));
      setNextEvolutions(descendants);
      setMessage('');
    } catch {
      clearPokemon('Erro ao buscar o Pokemon. Verifique sua conexao e tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSearch() {
    setShowSuggestions(false);
    await loadPokemon(query);
  }

  async function selectPokemon(name: string) {
    setQuery(name);
    setShowSuggestions(false);
    await loadPokemon(name, true);
  }

  async function selectSuggestion(name: string) {
    setQuery(name);
    setShowSuggestions(false);
    await loadPokemon(name, true);
  }

  function handleQueryChange(text: string) {
    setQuery(text);
    setShowSuggestions(text.trim().length > 0);

    if (message && selected) {
      setMessage('');
    }
  }

  const suggestions =
    showSuggestions && query.trim().length > 0
      ? allPokemons
          .filter((pokemon) => pokemon.name.includes(query.trim().toLowerCase()))
          .slice(0, 8)
      : [];

  function renderEvolutionList(data: PokemonPreview[], emptyText: string) {
    if (data.length === 0) {
      return <Text style={styles.emptyEvolution}>{emptyText}</Text>;
    }

    return (
      <FlatList
        horizontal
        data={data}
        keyExtractor={(item) => item.name}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.evoList}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.evoItem} onPress={() => selectPokemon(item.name)}>
            <Image source={{ uri: item.image }} style={styles.evoImage} />
            <Text style={styles.evoName}>{formatText(item.name)}</Text>
          </TouchableOpacity>
        )}
      />
    );
  }

  function renderSearchScreen() {
    return (
      <View style={styles.searchCard}>
        <View style={styles.header}>
          <View>
            <Text style={styles.kicker}>Busca Pokemon</Text>
            <Text style={styles.title}>Pokedex</Text>
          </View>
          <View style={styles.pokeballMark}>
            <View style={styles.pokeballLine} />
            <View style={styles.pokeballDot} />
          </View>
        </View>

        <View style={styles.searchRow}>
          <TextInput
            placeholder="Digite nome ou numero"
            placeholderTextColor="#7f8795"
            value={query}
            onChangeText={handleQueryChange}
            onFocus={() => setShowSuggestions(query.trim().length > 0)}
            style={styles.input}
            autoCapitalize="none"
            returnKeyType="search"
            onSubmitEditing={handleSearch}
          />
          <TouchableOpacity style={styles.searchButton} onPress={handleSearch}>
            <Text style={styles.searchButtonText}>Buscar</Text>
          </TouchableOpacity>
        </View>

        {suggestions.length > 0 ? (
          <View style={styles.suggestionsBox}>
            {suggestions.map((pokemon) => (
              <TouchableOpacity
                key={pokemon.name}
                style={styles.suggestionItem}
                onPress={() => selectSuggestion(pokemon.name)}
              >
                <Image source={{ uri: pokemon.image }} style={styles.suggestionImage} />
                <Text style={styles.suggestionName}>{formatText(pokemon.name)}</Text>
                <Text style={styles.suggestionId}>#{pokemon.id.padStart(3, '0')}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}

        {loading && <ActivityIndicator size="large" color="#ffcb05" style={styles.loader} />}

        {message ? <Text style={styles.message}>{message}</Text> : null}

        {selected ? (
          <TouchableOpacity
            activeOpacity={0.86}
            style={styles.selectedCard}
            onPress={() => setShowDetail(true)}
          >
            <Text style={styles.tapHint}>Toque no Pokemon para abrir detalhes</Text>
            <Image source={{ uri: selected.image }} style={styles.bigImage} />
            <Text style={styles.selectedName}>{formatText(selected.name)}</Text>
            <Text style={styles.selectedId}>#{selected.id.padStart(3, '0')}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }

  function renderDetailScreen() {
    if (!selected) {
      return null;
    }

    const mainType = selected.types[0] || 'normal';
    const accentColor = typeColors[mainType] || typeColors.normal;
    const descriptionPreview =
      selected.description.length > 138
        ? `${selected.description.slice(0, 138).trim()}...`
        : selected.description;

    return (
      <View style={[styles.detailScreen, { backgroundColor: accentColor }]}>
        <View style={styles.detailTopBar}>
          <TouchableOpacity style={styles.backButton} onPress={() => setShowDetail(false)}>
            <Text style={styles.backButtonText}>{'< Pokedex'}</Text>
          </TouchableOpacity>
          <Text style={styles.detailTitle}>{formatText(selected.name)}</Text>
          <Text style={styles.detailNumber}>#{selected.id.padStart(3, '0')}</Text>
        </View>

        <View style={styles.heroRow}>
          <View style={styles.heroImageBox}>
            <Image source={{ uri: selected.image }} style={styles.heroImage} />
          </View>

          <View style={styles.heroInfoBox}>
            <View style={styles.typeRow}>
              {selected.types.map((type) => (
                <View
                  key={type}
                  style={[styles.typePill, { backgroundColor: typeColors[type] || '#6d5f55' }]}
                >
                  <Text style={styles.typeText}>{formatText(type)}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.categoryPill}>{selected.category}</Text>
          </View>
        </View>

        <Text style={styles.descriptionTitle}>{selected.category} descricao</Text>
        <View style={styles.descriptionBox}>
          <Image source={{ uri: selected.image }} style={styles.descriptionImage} />
          <Text style={styles.descriptionText}>{descriptionPreview}</Text>
        </View>

        <View style={styles.factRow}>
          <View style={styles.factBox}>
            <Text style={styles.factIcon}>Peso</Text>
            <Text style={styles.factValue}>{selected.weight.toFixed(1)} kg</Text>
          </View>
          <View style={styles.factBox}>
            <Text style={styles.factIcon}>Altura</Text>
            <Text style={styles.factValue}>{selected.height.toFixed(1)} m</Text>
          </View>
          <View style={styles.factBox}>
            <Text style={styles.factIcon}>Tipo</Text>
            <Text style={styles.factValue}>{formatText(mainType)}</Text>
          </View>
        </View>

        <Text style={styles.detailSectionTitle}>Estatisticas</Text>
        <View style={styles.statsHeader}>
          <Text style={styles.statsHeaderText}>Min</Text>
          <Text style={[styles.statsHeaderText, styles.statsHeaderActive]}>Base</Text>
          <Text style={styles.statsHeaderText}>Max</Text>
        </View>
        <View style={styles.statsBox}>
          {selected.stats.map((stat) => (
            <View key={stat.name} style={styles.statRow}>
              <Text style={styles.statLabel}>{statLabels[stat.name] || formatText(stat.name)}</Text>
              <View style={styles.statTrack}>
                <View style={[styles.statFill, { width: `${Math.min(stat.value, 160) / 1.6}%` }]} />
              </View>
              <Text style={styles.statValue}>{stat.value}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.detailSectionTitle}>Habilidades</Text>
        <View style={styles.abilitiesBox}>
          <Text style={styles.abilitiesText}>
            {selected.abilities.map((ability) => formatText(ability)).join('  ')}
          </Text>
        </View>

        <Text style={styles.detailSectionTitle}>Anti evolucoes</Text>
        {renderEvolutionList(previousEvolutions, 'Este Pokemon nao tem forma anterior.')}

        <Text style={styles.detailSectionTitle}>Evolucoes</Text>
        {renderEvolutionList(nextEvolutions, 'Este Pokemon nao tem evolucao.')}
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <View style={styles.bg}>
        {showDetail && selected ? (
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.detailScrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {renderDetailScreen()}
          </ScrollView>
        ) : (
          <View style={styles.pokedexBackdrop}>
            <View style={styles.pokedexTopBar}>
              <View style={styles.pokedexLens}>
                <View style={styles.pokedexLensShine} />
              </View>
              <View style={[styles.pokedexLight, styles.redLight]} />
              <View style={[styles.pokedexLight, styles.yellowLight]} />
              <View style={[styles.pokedexLight, styles.greenLight]} />
            </View>

            <View style={styles.pokedexScreenFrame}>
              <View style={styles.pokedexScreenGlow} />
              <Image source={masterBallImage} style={styles.masterBallWatermark} resizeMode="contain" />
              <View style={styles.scanlineOne} />
              <View style={styles.scanlineTwo} />
              <View style={styles.gridLineVertical} />
              <View style={styles.gridLineHorizontal} />
              <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.searchScrollContent}
                keyboardShouldPersistTaps="handled"
              >
                {renderSearchScreen()}
              </ScrollView>
            </View>

            <View style={styles.pokedexBottomControls}>
              <View style={styles.controlPad}>
                <View style={styles.controlPadVertical} />
                <View style={styles.controlPadHorizontal} />
              </View>
              <View style={styles.controlButtonRow}>
                <View style={styles.controlButtonBlue} />
                <View style={styles.controlButtonGreen} />
              </View>
              <View style={styles.speakerLines}>
                <View style={styles.speakerLine} />
                <View style={styles.speakerLine} />
                <View style={styles.speakerLine} />
              </View>
            </View>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#6d1116',
  },
  bg: {
    flex: 1,
    backgroundColor: '#6d1116',
  },
  scroll: {
    flex: 1,
  },
  pokedexBackdrop: {
    flex: 1,
    backgroundColor: '#b91f2d',
    paddingHorizontal: 14,
    paddingTop: 16,
    paddingBottom: 14,
  },
  pokedexTopBar: {
    minHeight: 86,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    backgroundColor: '#d6323f',
    borderBottomWidth: 6,
    borderBottomColor: '#7f131b',
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
    elevation: 8,
  },
  pokedexLens: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 5,
    borderColor: '#edf7ff',
    backgroundColor: '#4fc3f7',
    marginRight: 18,
    shadowColor: '#8ee8ff',
    shadowOpacity: 0.9,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 14,
  },
  pokedexLensShine: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.86)',
    marginLeft: 10,
    marginTop: 8,
  },
  pokedexLight: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#5a0c12',
    marginRight: 9,
  },
  redLight: {
    backgroundColor: '#ff4d5b',
  },
  yellowLight: {
    backgroundColor: '#ffd45a',
  },
  greenLight: {
    backgroundColor: '#54d86d',
  },
  pokedexScreenFrame: {
    flex: 1,
    marginTop: 14,
    borderRadius: 20,
    borderWidth: 8,
    borderColor: '#6f1118',
    backgroundColor: '#111f28',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.34,
    shadowOffset: { width: 0, height: 16 },
    shadowRadius: 26,
    elevation: 12,
  },
  pokedexScreenGlow: {
    position: 'absolute',
    left: -40,
    top: -70,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(63, 211, 211, 0.22)',
  },
  masterBallWatermark: {
    position: 'absolute',
    right: -34,
    bottom: -22,
    width: 210,
    height: 210,
    opacity: 0.18,
  },
  scanlineOne: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '30%',
    height: 2,
    backgroundColor: 'rgba(114, 232, 228, 0.18)',
  },
  scanlineTwo: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '62%',
    height: 2,
    backgroundColor: 'rgba(114, 232, 228, 0.12)',
  },
  gridLineVertical: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '18%',
    width: 2,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  gridLineHorizontal: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: '18%',
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  pokedexBottomControls: {
    minHeight: 92,
    marginTop: 14,
    borderRadius: 18,
    backgroundColor: '#a81723',
    borderWidth: 3,
    borderColor: '#7f131b',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
  },
  controlPad: {
    width: 66,
    height: 66,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlPadVertical: {
    position: 'absolute',
    width: 20,
    height: 64,
    borderRadius: 6,
    backgroundColor: '#202632',
  },
  controlPadHorizontal: {
    position: 'absolute',
    width: 64,
    height: 20,
    borderRadius: 6,
    backgroundColor: '#202632',
  },
  controlButtonRow: {
    flexDirection: 'row',
    gap: 14,
  },
  controlButtonBlue: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#2a75bb',
    borderWidth: 3,
    borderColor: '#173b62',
  },
  controlButtonGreen: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#38b764',
    borderWidth: 3,
    borderColor: '#1f6d3b',
  },
  speakerLines: {
    width: 74,
  },
  speakerLine: {
    height: 7,
    borderRadius: 4,
    backgroundColor: '#5d0d13',
    marginVertical: 4,
  },
  searchScrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 24,
  },
  detailScrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    backgroundColor: '#9d3d08',
  },
  searchCard: {
    width: '100%',
    maxWidth: 760,
    backgroundColor: '#f7f9fc',
    borderRadius: 24,
    padding: 18,
    shadowColor: '#000',
    shadowOpacity: 0.24,
    shadowOffset: { width: 0, height: 16 },
    shadowRadius: 26,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  kicker: {
    color: '#2a75bb',
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 34,
    fontWeight: '800',
    color: '#161b28',
  },
  pokeballMark: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 5,
    borderColor: '#161b28',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pokeballLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 5,
    backgroundColor: '#161b28',
  },
  pokeballDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 4,
    borderColor: '#161b28',
    backgroundColor: '#fff',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  input: {
    flex: 1,
    height: 48,
    borderColor: '#d6dce8',
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    color: '#161b28',
    backgroundColor: '#fff',
    fontWeight: '600',
  },
  searchButton: {
    marginLeft: 10,
    height: 48,
    paddingHorizontal: 18,
    backgroundColor: '#2a75bb',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchButtonText: {
    color: '#fff',
    fontWeight: '800',
  },
  suggestionsBox: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#dfe5ef',
    marginTop: -6,
    marginBottom: 14,
    overflow: 'hidden',
  },
  suggestionItem: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eef2f7',
  },
  suggestionImage: {
    width: 42,
    height: 42,
    marginRight: 10,
  },
  suggestionName: {
    flex: 1,
    color: '#161b28',
    fontSize: 15,
    fontWeight: '800',
  },
  suggestionId: {
    color: '#697386',
    fontSize: 12,
    fontWeight: '800',
  },
  loader: {
    marginVertical: 16,
  },
  message: {
    color: '#586173',
    fontSize: 14,
    textAlign: 'center',
    marginVertical: 10,
  },
  selectedCard: {
    alignItems: 'center',
    paddingVertical: 18,
    borderRadius: 20,
    backgroundColor: '#fff',
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#e2e7f0',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 18,
    elevation: 4,
  },
  tapHint: {
    color: '#7f8795',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
  },
  bigImage: {
    width: 170,
    height: 170,
  },
  selectedName: {
    fontSize: 24,
    fontWeight: '800',
    marginTop: 8,
    color: '#161b28',
  },
  selectedId: {
    marginTop: 4,
    color: '#2a75bb',
    fontWeight: '800',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 210,
    backgroundColor: '#fff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e2e7f0',
    padding: 18,
  },
  emptyTitle: {
    color: '#161b28',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 8,
  },
  emptyText: {
    color: '#697386',
    fontSize: 14,
    textAlign: 'center',
  },
  detailScreen: {
    width: '100%',
    maxWidth: 760,
    minHeight: '100%',
    paddingHorizontal: 8,
    paddingTop: 12,
    paddingBottom: 28,
  },
  detailTopBar: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    minWidth: 86,
  },
  backButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  detailTitle: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '900',
  },
  detailNumber: {
    minWidth: 86,
    color: 'rgba(255,255,255,0.75)',
    fontWeight: '800',
    textAlign: 'right',
  },
  heroRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  heroImageBox: {
    flex: 1,
    minHeight: 102,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.44)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroImage: {
    width: 136,
    height: 136,
  },
  heroInfoBox: {
    flex: 1.2,
    minHeight: 102,
    borderRadius: 8,
    backgroundColor: 'rgba(172,65,8,0.72)',
    justifyContent: 'center',
    padding: 10,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  typePill: {
    flex: 1,
    borderRadius: 4,
    paddingVertical: 7,
    alignItems: 'center',
  },
  typeText: {
    color: '#fff',
    fontWeight: '800',
  },
  categoryPill: {
    overflow: 'hidden',
    borderRadius: 4,
    backgroundColor: '#b5282c',
    color: '#fff',
    textAlign: 'center',
    fontWeight: '800',
    paddingVertical: 8,
  },
  descriptionTitle: {
    color: '#fff',
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '900',
    marginTop: 18,
    marginBottom: 10,
  },
  descriptionBox: {
    minHeight: 62,
    borderRadius: 4,
    backgroundColor: '#b5282c',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  descriptionImage: {
    width: 48,
    height: 48,
    marginRight: 10,
  },
  descriptionText: {
    flex: 1,
    color: '#fff',
    fontSize: 12,
    lineHeight: 15,
  },
  factRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 16,
  },
  factBox: {
    flex: 1,
    minHeight: 54,
    borderRadius: 4,
    backgroundColor: 'rgba(89,35,6,0.66)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  factIcon: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 3,
  },
  factValue: {
    color: '#fff',
    fontSize: 13,
    textAlign: 'center',
  },
  detailSectionTitle: {
    color: '#fff',
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '900',
    marginTop: 18,
    marginBottom: 8,
  },
  statsHeader: {
    height: 26,
    borderRadius: 7,
    backgroundColor: 'rgba(255,255,255,0.16)',
    flexDirection: 'row',
    alignItems: 'center',
  },
  statsHeaderText: {
    flex: 1,
    color: '#fff',
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
  },
  statsHeaderActive: {
    overflow: 'hidden',
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.32)',
    paddingVertical: 5,
  },
  statsBox: {
    backgroundColor: 'rgba(89,35,6,0.72)',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statLabel: {
    width: 44,
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
  },
  statTrack: {
    flex: 1,
    height: 11,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.18)',
    overflow: 'hidden',
  },
  statFill: {
    height: '100%',
    borderRadius: 8,
    backgroundColor: '#dde51c',
  },
  statValue: {
    width: 34,
    color: '#fff',
    fontSize: 10,
    marginLeft: 6,
  },
  abilitiesBox: {
    minHeight: 36,
    borderRadius: 4,
    backgroundColor: 'rgba(89,35,6,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  abilitiesText: {
    color: '#fff',
    fontWeight: '800',
    textAlign: 'center',
  },
  evoList: {
    paddingVertical: 4,
    paddingBottom: 8,
  },
  evoItem: {
    alignItems: 'center',
    marginRight: 8,
    padding: 8,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 8,
    minWidth: 94,
  },
  evoImage: {
    width: 72,
    height: 72,
  },
  evoName: {
    marginTop: 6,
    color: '#fff',
    fontWeight: '800',
    fontSize: 12,
    textAlign: 'center',
  },
  emptyEvolution: {
    color: '#fff',
    backgroundColor: 'rgba(89,35,6,0.48)',
    borderRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    textAlign: 'center',
  },
});
