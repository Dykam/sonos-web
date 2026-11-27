const crypto = require('crypto');
const SpotifyWebApi = require('spotify-web-api-node');
const superagent = require('superagent');

// Spotify returns null for missing covers and unavailable tracks. Paged lists keep every entry:
// the client derives the next offset from the returned count. Detail views (playlist, album,
// artist) return everything at once with total equal to returned, so the client stops loading.
const imageURL = (images) => (images && images.length ? images[0].url : null);
const idFromURI = (uri) => (uri ? uri.split(':').slice(-1)[0] : null);
const firstArtist = (artists) => (artists && artists[0]) || {};
const present = (items) => items.filter(Boolean);
const withTrack = (items) => items.filter((item) => item && item.track);

class Spotify {
  constructor(sonosNetwork) {
    this.sonosNetwork = sonosNetwork;
    this.authScopes = ['user-read-private', 'user-library-read', 'playlist-read-private', 'streaming'];
    const port = process.env.NODE_ENV === 'production' ? process.env.PORT : process.env.CLIENT_PORT;
    this.credentials = {
      clientId: process.env.SPOTIFY_CLIENT_ID || 'd8058916213248f4b40bc0cc6d69ae46',
      clientSecret: process.env.SPOTIFY_CLIENT_SECRET || '2836db0cbfcc44e58de8c67265730a35',
      redirectUri: process.env.SPOTIFY_REDIRECT_URI || `http://localhost:${port}/spotify`,
    };
    this.spotifyApi = new SpotifyWebApi(this.credentials);
  }

  get authorizeURL() {
    // Spotify rejects an empty state parameter
    return this.spotifyApi.createAuthorizeURL(this.authScopes, crypto.randomBytes(8).toString('hex'));
  }

  async checkAuthorization(tokens) {
    if (this.spotifyApi.getAccessToken()) {
      return true;
    }
    if (tokens.refreshToken && tokens.refreshToken !== null) {
      this.spotifyApi.setRefreshToken(tokens.refreshToken);
      try {
        const data = await this.spotifyApi.refreshAccessToken();
        this.spotifyApi.setAccessToken(data.body.access_token);
        return true;
      } catch (error) {
        console.log(error);
        return false;
      }
    } else {
      return false;
    }
  }

  async authorizeCode(code) {
    const data = await this.spotifyApi.authorizationCodeGrant(code);
    this.spotifyApi.setAccessToken(data.body.access_token);
    this.spotifyApi.setRefreshToken(data.body.refresh_token);
    return { refreshToken: data.body.refresh_token };
  }

  async getUserPlaylists(options) {
    const refreshData = await this.spotifyApi.refreshAccessToken();
    this.spotifyApi.setAccessToken(refreshData.body.access_token);

    const data = await this.spotifyApi.getUserPlaylists(options);
    const items = data.body.items.map((item) => ({
      title: item.name,
      uri: item.uri,
      artist: null,
      album: null,
      albumArtURI: imageURL(item.images),
    }));
    const result = { total: String(data.body.total), returned: String(items.length), items };
    return result;
  }

  async getUserAlbums(options) {
    const refreshData = await this.spotifyApi.refreshAccessToken();
    this.spotifyApi.setAccessToken(refreshData.body.access_token);
    const data = await this.spotifyApi.getMySavedAlbums(options);
    const items = data.body.items.map((item) => ({
      title: item.album.name,
      uri: item.album.uri,
      artist: firstArtist(item.album.artists).name,
      artistURI: idFromURI(firstArtist(item.album.artists).uri),
      album: null,
      albumArtURI: imageURL(item.album.images),
    }));
    const result = { total: String(data.body.total), returned: String(items.length), items };
    return result;
  }

  async getUserSongs(options) {
    const refreshData = await this.spotifyApi.refreshAccessToken();
    this.spotifyApi.setAccessToken(refreshData.body.access_token);

    const data = await this.spotifyApi.getMySavedTracks(options);
    const items = data.body.items.map(({ track }) => ({
      title: track.name,
      uri: track.uri,
      artist: firstArtist(track.album.artists).name,
      artistURI: idFromURI(firstArtist(track.album.artists).uri),
      albumURI: idFromURI(track.album.uri),
      album: track.album.name,
      albumArtURI: imageURL(track.album.images),
    }));
    return { total: String(data.body.total), returned: String(items.length), items };
  }

  async searchPlaylists(searchTerm, options) {
    const refreshData = await this.spotifyApi.refreshAccessToken();
    this.spotifyApi.setAccessToken(refreshData.body.access_token);
    const data = await this.spotifyApi.searchPlaylists(searchTerm, options);
    const items = data.body.playlists.items.map((item) => ({
      title: item.name,
      uri: item.uri,
      artist: null,
      album: null,
      albumArtURI: imageURL(item.images),
    }));
    return { total: String(data.body.playlists.total), returned: String(items.length), items };
  }

  async searchAlbums(searchTerm, options) {
    const refreshData = await this.spotifyApi.refreshAccessToken();
    this.spotifyApi.setAccessToken(refreshData.body.access_token);
    const data = await this.spotifyApi.searchAlbums(searchTerm, options);
    const items = data.body.albums.items.map((item) => ({
      title: item.name,
      uri: item.uri,
      artist: firstArtist(item.artists).name,
      artistURI: idFromURI(firstArtist(item.artists).uri),
      album: null,
      albumArtURI: imageURL(item.images),
    }));
    return { total: String(data.body.albums.total), returned: String(items.length), items };
  }

  async searchArtists(searchTerm, options) {
    const refreshData = await this.spotifyApi.refreshAccessToken();
    this.spotifyApi.setAccessToken(refreshData.body.access_token);
    const data = await this.spotifyApi.searchArtists(searchTerm, options);
    const items = data.body.artists.items.map((item) => ({
      title: item.name,
      uri: item.uri,
      artist: null,
      album: null,
      albumArtURI: imageURL(item.images),
    }));
    return { total: String(data.body.artists.total), returned: String(items.length), items };
  }

  async searchSongs(searchTerm, options) {
    const refreshData = await this.spotifyApi.refreshAccessToken();
    this.spotifyApi.setAccessToken(refreshData.body.access_token);
    const data = await this.spotifyApi.searchTracks(searchTerm, options);
    const items = data.body.tracks.items.map((item) => ({
      title: item.name,
      uri: item.uri,
      artist: firstArtist(item.album.artists).name,
      artistURI: idFromURI(firstArtist(item.album.artists).uri),
      albumURI: idFromURI(item.album.uri),
      album: item.album.name,
      albumArtURI: imageURL(item.album.images),
    }));
    return { total: String(data.body.tracks.total), returned: String(items.length), items };
  }

  async _allItems(page) {
    const items = [...page.items];
    let { next } = page;
    while (next) {
      // eslint-disable-next-line no-await-in-loop
      const response = await superagent.get(next)
        .set('Authorization', `Bearer ${this.spotifyApi.getAccessToken()}`);
      items.push(...response.body.items);
      next = response.body.next;
    }
    return items;
  }

  async getPlaylist(id) {
    const data = await this.spotifyApi.getPlaylist(id);
    const playlist = {
      uri: data.body.uri,
      name: data.body.name,
      albumArtURI: imageURL(data.body.images),
    };
    // Development-mode apps get `items` (entries hold `item`) instead of `tracks`, and only for
    // playlists the user owns or collaborates on; other playlists come back without contents
    const page = data.body.items || data.body.tracks;
    if (!page) {
      return {
        ...playlist, total: '0', returned: '0', items: [], tracksUnavailable: true,
      };
    }
    const entries = (await this._allItems(page))
      .map((entry) => entry && { track: entry.item || entry.track });
    const items = withTrack(entries).map(({ track }) => ({
      title: track.name,
      uri: track.uri,
      artist: firstArtist(track.artists).name,
      artistURI: idFromURI(firstArtist(track.artists).uri),
      album: track.album.name,
      albumURI: idFromURI(track.album.uri),
      albumArtURI: imageURL(track.album.images),
    }));
    return {
      ...playlist, total: String(items.length), returned: String(items.length), items,
    };
  }

  async getTrackLinks(id) {
    const refreshData = await this.spotifyApi.refreshAccessToken();
    this.spotifyApi.setAccessToken(refreshData.body.access_token);
    const { body } = await this.spotifyApi.getTrack(id);
    return {
      albumURI: idFromURI(body.album && body.album.uri),
      artistURI: idFromURI(firstArtist(body.artists).uri),
    };
  }

  async getAlbum(id) {
    const data = await this.spotifyApi.getAlbum(id);
    const items = present(await this._allItems(data.body.tracks)).map((item) => ({
      title: item.name,
      uri: item.uri,
    }));
    return {
      total: String(items.length),
      returned: String(items.length),
      items,
      uri: data.body.uri,
      name: data.body.name,
      artist: firstArtist(data.body.artists).name,
      artistURI: idFromURI(firstArtist(data.body.artists).uri),
      albumArtURI: imageURL(data.body.images),
    };
  }

  async getArtistAlbums(id) {
    const data = await this.spotifyApi.getArtistAlbums(id);
    const albums = present(await this._allItems(data.body));
    const items = albums.map((item) => ({
      title: item.name,
      uri: item.uri,
      albumArtURI: imageURL(item.images),
    }));
    const artist = albums.length ? firstArtist(albums[0].artists) : {};
    return {
      total: String(items.length),
      returned: String(items.length),
      items,
      uri: artist.uri,
      name: artist.name,
    };
  }
}

module.exports = Spotify;
