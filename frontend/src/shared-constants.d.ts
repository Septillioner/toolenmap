declare module '@shared/constants.json' {
    const sharedConstants: {
        MAX_VISIBLE_SATELLITES: number;
        MAX_LOADED_SATELLITES: number;
        SEARCH_RESULT_LIMIT: number;
        SEARCH_QUERY_MIN_LENGTH: number;
        DEFAULT_GROUP_NAME: string;
        GROUP_QUERY_ALL: string;
    };
    export default sharedConstants;
}
