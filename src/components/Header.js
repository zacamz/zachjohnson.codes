import React from "react"
import { Link } from "react-router-dom"
import Emoji from "./Emoji"

const Header = () =>{

    return(
        <div className="Header">
            <h1>Zach Codes 
                <Link to="/About"> ? </Link>   
                <Link to="/Resume"> . </Link> 
                <Link to="/Projects" > ! </Link> 
                <Link to="/Links"> @ </Link> 
                <Link to="/Blog"> * </Link> 
                <Link to="/ArtQuestionMark"> ✏ </Link> 
                <Link to="/Now"> 👇 </Link> 
                <Link to="/Waves"><Emoji symbol="🌊" label="water-wave"/></Link>
                <Link to="/Decide"><Emoji symbol="🤔" label="deciding-face"/></Link>
                <Link to="/Wheel"><Emoji symbol="🎡" label="ferris-wheel"/></Link>
                <Link to="/Tuner"><Emoji symbol="🎸" label="guitar"/></Link>
                <Link to="/BookReview"><Emoji symbol="📖" label="book"/></Link>
                <Link to="/Rain"><Emoji symbol="☔" label="umbrella-rain"/></Link>
                <Link to="/BdayCountDown"><Emoji symbol="🎂" label="birthday-cake"/></Link>
                <Link to="/LatinSquare"><Emoji symbol="🟥" label="Square"/></Link>
                <Link to="/Walker"><Emoji symbol="🚶‍♀️" label="walker"/></Link>
                <Link to="/CodingTrain"><Emoji symbol="🚂" label="train"/></Link>
                <Link to="/CoolSites"><Emoji symbol="🕸️" label="web"/></Link>
                <Link to="/Beckner"><Emoji symbol="🚢" label="ship"/></Link>
                <Link to="/Less"> > </Link>
                
            </h1>
        </div>
    )
}

export default Header