const spookymode = document.querySelector(".spookymode");
const bg = document.querySelector(".bg");
const button_pressed = false

/*hiire liigutamisel veebilehele uuendab taskulambi positsiooni */
document.addEventListener("mousemove", (e) => {
    spookymode.style.setProperty("--x", e.clientX + "px");
    spookymode.style.setProperty("--y", e.clientY + "px");
});

/*uuendab taskulambi positsooni telefoni peal */
document.addEventListener("touchmove", (e) => {
    spookymode.style.setProperty("--x", e.clientX + "px");
    spookymode.style.setProperty("--y", e.clientY + "px");
});

/*Animatsioon taskulambi sujuvaks kadumiseks. Iga 10 ms tagant suurendab radial-gradient'i ringi raadiust ning lõpus seab musta tasandi läbipaistvaks */
function Fade(){
    let size = 150;
    let count = 0;
    bg.style.setProperty("--reveal", "deafult");
    const timer = setInterval(() => {
        if (count === 240) {

            clearInterval(timer);
            spookymode.style.setProperty("--clear", 100 + "%");
            
        } else {

            size += Math.max(screen.width,screen.height)/50;
            count++;
            spookymode.style.setProperty("--z", size + "px");
        }
        
    },10);
    
        
    }




