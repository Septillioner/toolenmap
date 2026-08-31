declare module '@shared/constants.json' {
    const sharedConstants: {
        MAX_VISIBLE_SATELLITES: number;
        MAX_LOADED_SATELLITES: number;
        SEARCH_RESULT_LIMIT: number;
        SEARCH_QUERY_MIN_LENGTH: number;
        DEFAULT_GROUP_NAME: string;
        GROUP_QUERY_ALL: string;
        STAR_CATALOG: {
            MAGIC_ASCII: string;
            SCHEMA_VERSION: number;
            HEADER_BYTES: number;
            RECORD_BYTES: number;
            EPOCH_JULIAN_YEAR: number;
            MAGNITUDE_SCALE: number;
            COLOR_INDEX_SCALE: number;
            COLOR_INDEX_MISSING: number;
            DEFAULT_LIMITING_MAGNITUDE: number;
            MIN_LIMITING_MAGNITUDE: number;
            MAX_LIMITING_MAGNITUDE: number;
            MAX_RENDERED_STARS: number;
            SEARCH_RESULT_LIMIT: number;
            SEARCH_QUERY_MIN_LENGTH: number;
        };
    };
    export default sharedConstants;
}
