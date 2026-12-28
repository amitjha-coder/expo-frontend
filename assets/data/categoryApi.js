const categoryApi = {
  status: true,
  data: {
    /* ---------------- BANNERS ---------------- */
    banners: {
      horizontal: [
        {
          id: "b1",
          image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Best_Seller_V3.jpg_1.jpg?v=1776596789",
          cta: "/category/bestsellers",
        },
        {
          id: "b2",
          image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Hexa_V2.jpg?v=1762843077",
          cta: "/category/hexa",
        },
        {
          id: "b3",
          image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Bezel_67fedcb7-1524-4b30-95c5-27986e403f21.jpg?v=1762841804",
          cta: "/category/sports-collection",
        },
      ],
      single: {
        id: "b4",
        image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Cotton_Candy_Menu_bAr_v2.jpg?v=1766136159",
        cta: "/category/cotton-candy",
      },
    },

    /* ---------------- CATEGORIES ---------------- */
    categories: [
      { id: "bestsellersMenu", title: "Bestsellers", route: "/category/bestsellers", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Untitled_design_41_2.png?v=1778047861" },
      { id: "favoritesMenu", title: "Lucira Express", route: "/category/lucira-express", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Best_Seller_Mobile_Menu_F1_a6642a37-0829-46c0-99e8-70d8560847c4.png?v=1777287813" },
      { id: "engagementbridalMenu", title: "Engagement & Bridal", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Untitled_design_32_2.png?v=1778047861" },
      { id: "ringsMenu", title: "RINGS", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Untitled_design_33_2.png?v=1778047862" },
      { id: "earringsMenu", title: "EARRINGS", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Untitled_design_35_2.png?v=1778047862" },
      { id: "morejewelryMenu", title: "MORE JEWELRY", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Untitled_design_34_2.png?v=1778047861" },
      { id: "solitaireMenu", title: "SOLITAIRE", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Untitled_design_36_2.png?v=1778047862" },
      { id: "collectionsMenu", title: "COLLECTIONS", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Untitled_design_37_2.png?v=1778047861" },
      { id: "giftingMenu", title: "GIFTING", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Untitled_design_38_2.png?v=1778047861" },
      { id: "9kt", title: "9KT COLLECTION", badge: "", route: "/category/9kt-collection", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Untitled_design_39_2.png?v=1778047861" },
    ],

    /*----------------details-------------------*/
    engagementbridalMenu: {
      title: "Engagement & Bridal",
      sections: [
        {
          id: "shop-by-style",
          title: "Shop By Style",
          items: [
            { title: "Solitaire", route: "/category/solitaires-engagement-bridal-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Solitaire_Shop_by_Style_Engagement_Ring_F2.png?v=1777528889" },
            { title: "Halo", route: "/category/halo-engagement-bridal-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Halo_Shop_by_Style_Engagement_Ring_F2.png?v=1777529004" },
            { title: "Side Stone", route: "/category/side-stone-engagement-bridal-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Side_Stone_Shop_by_Style_Engagement_Ring_F2.png?v=1777529096" },
            { title: "Trilogy", route: "/category/trilogy-engagement-bridal-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Trilogy_Shop_by_Style_Engagement_Ring_F2.png?v=1777529217" },
            { title: "Toi et Moi", route: "/category/toi-et-moi-engagement-bridal-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Toi_Et_Moi_Shop_by_Style_Engagement_Ring_F2.png?v=1777529402" },
            { title: "Eternity", route: "/category/eternity-engagement-bridal-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Eternity_Shop_by_Style_Engagement_Ring_F2.png?v=1777529454" },
            { title: "Stackable", route: "/category/stackable-engagement-bridal-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Stackable_Shop_by_Style_Engagement_Ring_F2.png?v=1777529521" },
            { title: "Couple Band", route: "/category/couple-bands-engagement-bridal-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Couple_Bands_Shop_by_Style_Engagement_Ring_F2.png?v=1777529575" },
            { title: "Men's", route: "/category/engagement-bridal-rings-for-men", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Mens_Shop_by_Style_Engagement_Ring_F2.png?v=1777533091" },
            { title: "Hidden Halo Rings", route: "/category/hidden-halo-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Hidden_halo_ring_icon_8e1f236b-4d66-44da-a4d3-5ac162186b9c.png?v=1798448555" },
          ],
        },
        {
          id: "shopbyshape",
          title: "Shop By Shape",
          items: [
            { title: "Emerald", route: "/category/emerald-lab-grown-diamond-engagement-bridal-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Emerald_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697823" },
            { title: "Marquise", route: "/category/marquise-lab-grown-diamond-engagement-bridal-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Marquise_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697835" },
            { title: "Oval", route: "/category/oval-lab-grown-diamond-engagement-bridal-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Oval_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697847" },
            { title: "Pear", route: "/category/pear-lab-grown-diamond-engagement-bridal-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Pear_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697857" },
            { title: "Princess", route: "/category/princess-lab-grown-diamond-engagement-bridal-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Princess_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697884" },
            { title: "Round", route: "/category/round-lab-grown-diamond-engagement-bridal-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Round_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697896" },
            { title: "Heart", route: "/category/heart-lab-grown-diamond-engagement-bridal-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Heart_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697936" },
            { title: "Cushion", route: "/category/cushion-lab-grown-diamond-engagement-bridal-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Cushion_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697929" },
            { title: "Special Cuts", route: "/category/special-cuts-lab-grown-diamond-engagement-bridal-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Hexa_1.png?v=1777724104" },
          ],
        },
        {
          id: "shopbyprice",
          title: "Shop By Price",
          items: [
            { title: "Below 50k", route: "/category/engagement-bridal-rings-below-50k" },
            { title: "50k-100k", route: "/category/engagement-bridal-rings-between-50k-100k" },
            { title: "100k-150k", route: "/category/engagement-bridal-rings-between-100k-150k" },
            { title: "150k-200k", route: "/category/engagement-bridal-rings-between-150k-200k" },
            { title: "200k and above", route: "/category/engagement-bridal-rings-above-200k" },
          ],
        }
      ],
    },

    ringsMenu: {
      title: "Rings",
      sections: [
        {
          id: "shop-by-style",
          title: "Shop By Style",
          items: [
            { title: "Engagement", route: "/category/engagement-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/ENGAGE_1.png?v=1777297384" },
            { title: "Solitaire", route: "/category/solitaire-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/SOLITA_1_26d23fff-eb10-44a4-b610-1e4ba82822d3.png?v=1777297383" },
            { title: "Eternity", route: "/category/eternity-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Eternity_Shop_by_Style_Ring_F2.png?v=1777023257" },
            { title: "Stackable", route: "/category/stackable-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Stackable_Shop_by_Style_Ring_F2.png?v=1777023317" },
            { title: "Casual", route: "/category/casual-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Casual_Shop_by_Style_Rings_F2.png?v=1777297382" },
            { title: "Gemstone", route: "/category/gemstone-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Gemstone_Shop_by_Style_Rings_F2.png?v=1777297382" },
            { title: "Men's", route: "/category/rings-for-men", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Mens_Shop_by_Style_Engagement_Ring_F2.png?v=1777533091" },
            { title: "Vintage Rings", route: "/category/vintage-gold-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Vintage_ring_icon_4a07d180-91ae-4f45-99fb-96d5fa64b62a.png?v=1798448405" },
            { title: "Twisted Rings", route: "/category/twisted-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Twisted_ring_icon_034311e8-1e87-4ba4-97ea-551144b7c2a7.png?v=1798448404" },
            { title: "Statement Ring", route: "/category/statement-gold-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Statement_ring_icon_8655bcab-599c-41f3-991f-15a37dcedb32.png?v=1798448405" },
          ],
        },
        {
          id: "shopbyshape",
          title: "Shop By Shape",
          items: [
            { title: "Cushion", route: "/category/cushion-lab-grown-diamond-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/CUSHIO_1_0d6fe612-bb55-4cc6-939c-921c20015379.png?v=1777359982" },
            { title: "Emerald", route: "/category/emerald-lab-grown-diamond-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/EMERAL_1.png?v=1777359968" },
            { title: "Pear", route: "/category/pear-lab-grown-diamond-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/PEARSH_1.png?v=1777359958" },
            { title: "Marquise", route: "/category/marquise-lab-grown-diamond-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/MARQUI_1.png?v=1777359977" },
            { title: "Heart", route: "/category/heart-lab-grown-diamond-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/HEARTS_1.png?v=1777359962" },
            { title: "Round", route: "/category/round-lab-grown-diamond-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/ROUNDS_1.png?v=1777359950" },
            { title: "Oval", route: "/category/oval-lab-grown-diamond-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/OVALSH_1.png?v=1777359973" },
            { title: "Princess", route: "/category/princess-lab-grown-diamond-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/PRINCE_1.png?v=1777359934" },
            { title: "Special Cuts", route: "/category/special-cuts-lab-grown-diamond-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Heart_Shop_by_Shape.png?v=1778224451" },
          ],
        },
        {
          id: "shopbyprice",
          title: "Shop By Price",
          items: [
            { title: "Below 25k", route: "/category/rings-below-25k" },
            { title: "25k-50k", route: "/category/rings-between-25k-50k" },
            { title: "50k-75k", route: "/category/rings-between-50k-75k" },
            { title: "75k-100k", route: "/category/rings-between-75k-100k" },
            { title: "100k - 150k", route: "/category/rings-between-100k-150k" },
            { title: "150k and Above", route: "/category/rings-above-150k" },
          ],
        }
      ],
    },

    earringsMenu: {
      title: "Earrings",
      sections: [
        {
          id: "shop-by-style",
          title: "Shop By Style",
          items: [
            { title: "Hoops", route: "/category/hoops-earrings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Hoops_Shop_by_Style_Earrings_F2.png?v=1777550416" },
            { title: "Studs", route: "/category/studs-earrings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Studs_Shop_by_Style_Earrings_F2.png?v=1777550510" },
            { title: "Sui Dhaga", route: "/category/sui-dhaga-earrings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Sui_Dhagas_Shop_by_Style_Earrings_F2.png?v=1777550447" },
            { title: "Dangles", route: "/category/dangles-earrings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Dangles_Shop_by_Style_Earrings_F2.png?v=1777550538" },
            { title: "Solitaire", route: "/category/solitaire-earrings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Solitaire_Shop_by_Style_Earring_F2.png?v=1777026387" },
            { title: "Halo", route: "/category/halo-earrings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Halo_Shop_by_Style_Earrings_F2.png?v=1777550568" },
            { title: "Gemstone", route: "/category/gemstone-earrings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Gemstone_Shop_by_Style_Earrings_F2.png?v=1777550475" },
            { title: "Men's", route: "/category/earrings-for-men", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Mens_Shop_by_Style_Earrings_F2.png?v=1777550605" },
            { title: "Statement Earrings", route: "/category/statement-earrings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Statement_Earrings_icon_054a3fae-1c62-4152-93b3-8bf14c791e29.png?v=1798448405" },
          ],
        },
        {
          id: "shopbyshape",
          title: "Shop By Shape",
          items: [
            { title: "Round", route: "/category/round-lab-grown-diamond-earrings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Round_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697896" },
            { title: "Emerald", route: "/category/emerald-lab-grown-diamond-earrings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Emerald_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697823" },
            { title: "Marquise", route: "/category/marquise-lab-grown-diamond-earrings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Marquise_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697835" },
            { title: "Cushion", route: "/category/cushion-lab-grown-diamond-earrings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Cushion_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697929" },
            { title: "Oval", route: "/category/oval-lab-grown-diamond-earrings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Oval_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697847" },
            { title: "Pear", route: "/category/pear-lab-grown-diamond-earrings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Pear_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697857" },
            { title: "Princess", route: "/category/princess-lab-grown-diamond-earrings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Princess_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697884" },
            { title: "Special Cuts", route: "/category/special-cuts-lab-grown-diamond-earrings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Hexa_1.png?v=1777724104" },
          ],
        },
        {
          id: "shopbyprice",
          title: "Shop By Price",
          items: [
            { title: "Below 15k", route: "/category/earrings-below-15k" },
            { title: "15k - 30k", route: "/category/earrings-between-15k-30k" },
            { title: "30k - 50k", route: "/category/earrings-between-30k-50k" },
            { title: "50k - 75k", route: "/category/earrings-between-50k-75k" },
            { title: "75k - 100k", route: "/category/earrings-between-75k-100k" },
            { title: "100k - 150k", route: "/category/earrings-between-100k-150k" },
            { title: "150k and above", route: "/category/earrings-above-150k" },
          ],
        }
      ],
    },

    morejewelryMenu: {
      title: "More Jewellery",
      sections: [
        {
          id: "bracelet",
          title: "Bracelets",
          items: [
            { title: "Chain Bracelets", route: "/category/chain-bracelets", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/CHAINB_1.png?v=1777299240" },
            { title: "Cuff Bracelets", route: "/category/cuff-bracelets", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/CUFFBR_1.png?v=1777299240" },
            { title: "Tennis Bracelets", route: "/category/tennis-bracelets", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/TENNIS_1.png?v=1777299240" },
            { title: "Men's", route: "/category/mens-bracelets", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/MENBRA_1.png?v=1777299240" },
          ],
        },
        {
          id: "necklace",
          title: "Necklaces",
          items: [
            { title: "Statement Necklaces", route: "/category/statement-necklaces", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/STATEM_1.png?v=1777356321" },
            { title: "Chain Necklaces", route: "/category/chain-necklaces", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/CHAINN_1.png?v=1777356321" },
            { title: "Pendant Necklaces", route: "/category/pendant-necklaces", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/PENDAN_1.png?v=1777356321" },
            { title: "Tennis Necklaces", route: "/category/tennis-necklaces", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/TENNIS_1_ba4500bb-b5b2-4ce1-8e0e-9831446d3d69.png?v=1777356320" },
            { title: "Mangalsutra Necklaces", route: "/category/mangalsutra-necklaces", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/MANGAL_2.png?v=1777356678" },
          ],
        },
        {
          id: "mangalsutra",
          title: "Mangalsutra",
          items: [
            { title: "Mangalsutra Necklaces", route: "/category/mangalsutra-necklaces", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/MANGAL_2.png?v=1777356678" },
            { title: "Mangalsutra Bracelets", route: "/category/mangalsutra-bracelets", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/MANGAL_1.png?v=1777356678" },
          ],
        },
        {
          id: "plainGold",
          title: "Plain Gold",
          items: [
            { title: "Gold Rings", route: "/category/gold-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Gold_Rings_More_Jewelry_F2.png?v=1777356978" },
            { title: "Gold Chains", route: "/category/gold-chains", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Gold_Chains_More_Jewelry_F2.png?v=1777356977" },
            { title: "Gold Earrings", route: "/category/gold-earrings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/GOLDEA_1.png?v=1777356978" },
            { title: "Gold Bracelets", route: "/category/gold-bracelets", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/GOLDBR_1.png?v=1777356978" },
            { title: "Gold Necklaces", route: "/category/gold-necklaces", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/GOLDNE_1.png?v=1777356978" },
            { title: "Gold Coins", route: "/category/gold-coins", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Gold_Coin_More_Jewelry_F2.png?v=1777356978" },
          ],
        },
        {
          id: "others",
          title: "Others",
          items: [
            { title: "Nosepins", route: "/category/nosepins", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Nosepins_More_Jewelry_F2_9c91c42f-f8d4-4fde-ade4-ee2e3d97d6d5.png?v=1777550935" },
            { title: "Men's Stud", route: "/category/pendants", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Pendants_More_Jewelry_F2.png?v=1777357190" }
          ],
        },
      ],
    },

    solitaireMenu: {
      title: "Solitaire",
      sections: [
        {
          id: "shop-by-category",
          title: "Shop By Category",
          items: [
            { title: "Rings", route: "/category/solitaire-rings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/SOLITA_1_26d23fff-eb10-44a4-b610-1e4ba82822d3.png?v=1777297383" },
            { title: "Earrings", route: "/category/solitaire-earrings", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Solitaire_Shop_by_Style_Earring_F2.png?v=1777026387" },
            { title: "Bracelets", route: "/category/solitaire-bracelets", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Bracelets_Shop_by_Category_Solitaire_F2.png?v=1777357608" },
            { title: "Necklaces", route: "/category/solitaire-necklaces", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Necklaces_Shop_by_Category_Solitaire_F2.png?v=1777551213" },
            { title: "Pendants", route: "/category/solitaire-pendants", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Pendants_Shop_by_Category_Solitaire_F2.png?v=1777358801" },
            { title: "Men's Solitaire", route: "/category/solitaires-for-men", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Mens_Shop_by_Category_Solitaire_F2.png?v=1777358850" },
          ],
        },
        {
          id: "shopbyshape",
          title: "Shop By Shape",
          items: [
            { title: "Round", route: "/category/round-lab-grown-diamond-solitaires", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Round_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697896" },
            { title: "Heart", route: "/category/heart-lab-grown-diamond-solitaires", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Heart_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697936" },
            { title: "Oval", route: "/category/oval-lab-grown-diamond-solitaires", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Oval_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697847" },
            { title: "Marquise", route: "/category/marquise-lab-grown-diamond-solitaires", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Marquise_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697835" },
            { title: "Princess", route: "/category/princess-lab-grown-diamond-solitaires", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Princess_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697884" },
            { title: "Emerald", route: "/category/emerald-lab-grown-diamond-solitaires", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Emerald_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697823" },
            { title: "Pear", route: "/category/pear-lab-grown-diamond-solitaires", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Pear_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697857" },
            { title: "Cushion", route: "/category/cushion-lab-grown-diamond-solitaires", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Cushion_Shop_by_Shape_Engagement_Ring_F2.png?v=1777697929" },
            { title: "Special Cuts", route: "/category/solitaires-special-cuts", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Hexa_1.png?v=1777724104" },
          ],
        },
        {
          id: "shopbyprice",
          title: "Shop By Price",
          items: [
            { title: "Below 50k", route: "/category/solitaires-below-50k" },
            { title: "50k-100k", route: "/category/solitaires-between-50k-100k" },
            { title: "100k-150k", route: "/category/solitaires-between-100k-150k" },
            { title: "150k-200k", route: "/category/solitaires-between-150k-200k" },
            { title: "200K - 300K", route: "/category/solitaires-between-200k-300k" },
            { title: "300k and above", route: "/category/solitaires-above-300k" },
          ],
        },
      ],
    },

    collectionsMenu: {
      title: "Collections",
      sections: [
        {
          id: "all_collections",
          items: [
            { title: "Cotton Candy", route: "/category/cotton-candy", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/DSC09789.jpg_1_1_1.jpg?v=1778057979" },
            { title: "On the Move", route: "/category/sports-collection", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Lucira_24-5-25_46094.jpg_1_1.jpg?v=1778058220" },
            { title: "Hexa", route: "/category/hexa", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Lucira_aug_2564003.jpg_1_1.jpg?v=1778058219" },
            { title: "Eterna Bands", route: "/category/eterna", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Lucira2009-03-2026_104951.jpg_1_1.jpg?v=1778058220" },
          ],
        },
      ],
    },

    giftingMenu: {
      title: "Gifting",
      sections: [
        {
          id: "gifts",
          title: "Gifts",
          items: [
            { title: "Valentine's", route: "/category/valentines-gifts", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Valentine_Shop_by_Occasion_Gifting_F2.png?v=1777715239" },
            { title: "Birthday", route: "/category/birthday-gifts", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Birthday_Shop_by_Occasion_Gifting_F2.png" },
            { title: "Anniversary", route: "/category/anniversary-gifts", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Anniversary_Shop_by_Occasion_Gifting_F2.png" },
            { title: "Wedding", route: "/category/wedding-gifts", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Wedding_Shop_by_Occasion_Gifting_F2.png?v=1777715215" },
          ],
        },
        {
          id: "ShopFor",
          title: "Shop For",
          items: [
            { title: "For Her", route: "/category/gifts-for-her", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/For_Her_Shop_for_Gifting_F2.png?v=1777558116" },
            { title: "For Him", route: "/category/gifts-for-him", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/For_Him_Shop_for_Gifting_F2.png?v=1777558159" },
            { title: "For Couples", route: "/category/gifts-for-couples", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/For_Couple_Shop_for_Gifting_F2.png?v=1777558192" },
            { title: "For Mother", route: "/category/gifts-for-mother", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/For_Mother_Shop_for_Gifting_F2.png?v=1777558222" },
            { title: "For Father", route: "/category/gifts-for-father", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/For_Father_2_circle.png" },
            { title: "For Kids", route: "/category/gifts-for-kids", image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/For_Kid_Shop_for_Gifting_F2.png" },
          ],
        },
      ],
    },
    /* ---------------- SERVICES ---------------- */
    services: [
      {
        id: "whatsapp",
        title: "WhatsApp Us",
        description:
          "Chat with us instantly for product details, styling tips, or quick assistance.",
        icon: "whatsapp",
        cta: "https://wa.me/91XXXXXXXXXX",
      },
      {
        id: "vault",
        title: "Vault Of Dreams",
        description:
          "Pay for 9 months, and get the 10th month free – your smart jewellery savings plan.",
        icon: "vault",
        cta: "/vault-of-dreams",
      },
      {
        id: "video-call",
        title: "Video Call",
        description:
          "Explore and shop jewellery live with our experts over a video call.",
        icon: "video",
        cta: "/video-call",
      },
      {
        id: "store-visit",
        title: "Visit Store",
        description:
          "Visit our stores to explore and try your favorite designs in person.",
        icon: "store",
        cta: "/store-locator",
      },
    ],
  },
};

export default categoryApi;
