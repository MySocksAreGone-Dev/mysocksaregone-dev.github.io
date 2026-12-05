/* NEON RUSH - game content and tuning */
window.GAME_DATA = {
  laps: 3,
  opponents: 5,
  cars: [
    {id:"pulse",name:"NR-01 PULSE",short:"PULSE",desc:"Balanced street machine",price:0,color:0x18dfff,maxSpeed:190,accel:34,handling:2.8,nitro:100},
    {id:"viper",name:"NR-02 VIPER",short:"VIPER",desc:"Raw speed. Wild handling.",price:3500,color:0xff365e,maxSpeed:225,accel:43,handling:2.15,nitro:90},
    {id:"phantom",name:"NR-03 PHANTOM",short:"PHANTOM",desc:"Precision-built drift machine",price:5200,color:0xb34bff,maxSpeed:200,accel:37,handling:3.7,nitro:110},
    {id:"overdrive",name:"NR-04 OVERDRIVE",short:"OVERDRIVE",desc:"The ultimate street weapon",price:9000,color:0x8dff42,maxSpeed:250,accel:48,handling:3.1,nitro:120}
  ],
  track: {
    name:"NEON CITY",
    // Closed circuit in X/Z world coordinates
    points:[
      [0,0],[0,115],[42,155],[105,155],[145,115],[145,20],
      [112,-25],[55,-25],[20,-65],[20,-135],[-25,-170],
      [-105,-170],[-150,-125],[-150,-35],[-110,0],[-45,0]
    ]
  },
  upgrades: {engine:1,handling:1,nitro:1}
};
