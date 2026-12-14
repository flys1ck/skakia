create table game_analyses (
    id integer primary key not null,
    created_at timestamp default current_timestamp not null,
    source text not null check (source in ('lichess', 'chessdotcom')),
    game_id text not null,
    engine text not null,
    nodes_per_position integer not null,
    positions text not null check (json_valid(positions)),
    unique (source, game_id)
);
