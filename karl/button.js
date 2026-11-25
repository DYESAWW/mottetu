const button = document.querySelector(".button");
const cow = document.querySelector(".cow");
const moo = document.querySelector(".moo");
let has_faded = false;

function Randomizer(element) {

    const min = 20
    const max = 80
    const random_x = Math.floor(min + Math.random() * (max-min));
    const random_y = Math.floor(min + Math.random() * (max-min));
    element.style.left = random_x + "%";
    element.style.top = random_y + "%";

}
Randomizer(button);

function Cow_Spawn() {
    if (has_faded == false){
        Fade();
        has_faded = true;
    }

    Randomizer(cow);
    cow.style.display = "block";

    moo.style.left = `calc(${cow.style.left} + 90px )`;
    moo.style.top = `calc(${cow.style.top} - 30px )`;
    moo.style.display = "block";

}


button.addEventListener("click",Cow_Spawn);
