<template>
  <v-container fluid fill-height pa-0>
    <vue-headful :title="documentTitle"></vue-headful>
    <v-container fill-height fluid class="now-playing">
      <v-layout align-center justify-center row wrap>
        <v-flex xs12 align-center justify-center>
          <div class="text-xs-center pb-3">
            <room-dropdown-menu></room-dropdown-menu>
          </div>
          <div class="v-responsive v-image">
            <div v-lazy:background-image="albumArtURL"
              class="background-image"
              :class="$style.albumArt"
              :key="albumArtURL">
            </div>
          </div>
          <v-flex xs12>
            <div class="text-xs-center">
              <v-card-title class="d-block pt-4">
                <div @mouseover="tooltipOnOverFlow"
                  class="headline text-truncate font-weight-medium">
                  {{ track }}
                </div>
                <v-layout justify-center>
                  <component :is="artistLink ? 'router-link' : 'span'"
                    @mouseover="tooltipOnOverFlow"
                    :to="artistLink"
                    class="item-link artist text-truncate text-xs-center pa-0">
                    {{ artist }}
                  </component>
                  <span v-if="artist && album" class="item-link-separator">•</span>
                  <component :is="albumLink ? 'router-link' : 'span'"
                    v-if="album"
                    @mouseover="tooltipOnOverFlow"
                    :to="albumLink"
                    class="item-link album text-truncate text-xs-center pa-0">
                    {{ album }}
                  </component>
                </v-layout>
              </v-card-title>
            </div>
          </v-flex>
        </v-flex>
      </v-layout>
    </v-container>
  </v-container>
</template>

<script>
import RoomDropdownMenu from '@/components/RoomDropdownMenu.vue';
import tooltipOnOverflow from '@/mixins/tooltipOnOverflow';
import spotifyAPI from '@/services/API/services/spotify';

export default {
  name: 'NowPlaying',
  mixins: [tooltipOnOverflow],
  components: { RoomDropdownMenu },
  data: () => ({
    spotifyLinks: null,
  }),
  watch: {
    spotifyTrackId: {
      immediate: true,
      async handler(trackId) {
        this.spotifyLinks = null;
        if (!trackId) return;
        try {
          const response = await spotifyAPI.getTrackLinks(trackId);
          if (trackId === this.spotifyTrackId) this.spotifyLinks = response.data;
        } catch (error) {
          // Not authorized with Spotify, or the lookup failed: names stay unlinked
        }
      },
    },
  },
  computed: {
    spotifyTrackId() {
      const uri = this.activeZoneGroup && this.activeZoneGroup.track
        && this.activeZoneGroup.track.uri;
      const match = uri && decodeURIComponent(uri).match(/spotify:track:([A-Za-z0-9]+)/);
      return match ? match[1] : null;
    },
    artistLink() {
      if (this.spotifyTrackId) {
        const id = this.spotifyLinks && this.spotifyLinks.artistURI;
        return id ? `/spotify/artist/${id}` : null;
      }
      return this.artist ? `/artist/${this.encodedArtist}` : null;
    },
    albumLink() {
      if (this.spotifyTrackId) {
        const id = this.spotifyLinks && this.spotifyLinks.albumURI;
        return id ? `/spotify/album/${id}` : null;
      }
      return this.artist ? `/album/${this.encodedAlbum}` : null;
    },
    documentTitle() {
      return this.$store.state.documentTitleForActiveGroup || 'Now Playing - Sonos Web';
    },
    activeZoneGroupId() {
      return this.$store.state.activeZoneGroupId;
    },
    activeZoneGroup() {
      return this.$store.getters.activeZoneGroup;
    },
    track() {
      return this.$store.getters.trackTitleForGroup(this.activeZoneGroupId);
    },
    artist() {
      if (this.activeZoneGroup && this.activeZoneGroup.track) {
        return this.activeZoneGroup.track.artist;
      }
      return '';
    },
    album() {
      if (this.activeZoneGroup && this.activeZoneGroup.track) {
        return this.activeZoneGroup.track.album;
      }
      return '';
    },
    albumArtURL() {
      return this.$store.getters.albumArtURLForGroup(this.activeZoneGroupId);
    },
    encodedArtist() {
      return this.$Base64.encodeURI(this.artist);
    },
    encodedAlbum() {
      return this.$Base64.encodeURI(this.album);
    },
  },
};
</script>

<style module>
.albumArt {
  width: calc(100vh - 400px);
  height: calc(100vh - 400px);
  max-width: 500px;
  max-height: 500px;
  min-width: 150px;
  margin: 0 auto;
  position: relative;
}
</style>
