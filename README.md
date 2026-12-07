# Paper io 3

A map-based territory game with 20 South Korean map stages. Choose a region, capture every land area, and open the next one. The play area is five times wider and taller than the original board; the camera follows the player while the overview map shows the full region.

## Play

Open `index.html` in a modern browser. Choose an unlocked stage and steer with WASD or the arrow keys. The player turns smoothly, so you can take curved routes. On mobile, use the virtual joystick for continuous steering, the direction pad for quick turns, or swipe the map.

Each region keeps its detailed curved outline as a solid wall. Detached islands keep their real coastlines and can be reached by ferry with the island travel button or the F key. The upper-right minimap shows your position and captured land. Draw a route outside your territory and reconnect it to claim the enclosed area. You can travel through rival territory. Cut across the rival's exposed route or touch the rival to knock them out; they return after a short pause. The rival can also break your exposed route, which clears that line without ending the stage.

## Maps and stages

The 20 stages include South Korea's 17 first-level administrative areas, followed by the Capital Area, Yeongnam Area, and the full country. City and province outlines are based on 2018 KOSTAT SGIS administrative boundary data, simplified for the game. Map data is provided under Korea Open Government License Type 1 by the Statistics Korea Statistical Geographic Information Service. See the [map data repository](https://github.com/southkorea/southkorea-maps) and its [data license note](https://github.com/southkorea/southkorea-maps/blob/master/kostat/2018/json/LICENSE.md).

## License

Game source code: MIT. The boundary data follows the separate source license noted above.
